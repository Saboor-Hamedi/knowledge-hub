import { ErrorHandler } from '../../../utils/error-handler'

export class KMUploadView {
  private container: HTMLElement
  private removeProgressCb?: () => void

  // Bound listeners
  private _onBrowseClick: () => void
  private _onDragOver: (e: DragEvent) => void
  private _onDragLeave: () => void
  private _onDrop: (e: DragEvent) => void
  private _onFileChange: () => void
  private _onCancelClick: () => void
  private _onAddMoreClick: () => void

  constructor(container: HTMLElement) {
    this.container = container

    this._onBrowseClick = () => {
      const fileInput = this.container.querySelector('#ingestion-file-input') as HTMLInputElement
      if (fileInput) fileInput.click()
    }
    
    this._onDragOver = (e: DragEvent) => {
      e.preventDefault()
      const dropzone = this.container.querySelector('#ingestion-dropzone') as HTMLElement
      if (dropzone) dropzone.classList.add('dragover')
    }

    this._onDragLeave = () => {
      const dropzone = this.container.querySelector('#ingestion-dropzone') as HTMLElement
      if (dropzone) dropzone.classList.remove('dragover')
    }

    this._onDrop = (e: DragEvent) => {
      e.preventDefault()
      const dropzone = this.container.querySelector('#ingestion-dropzone') as HTMLElement
      if (dropzone) dropzone.classList.remove('dragover')
      
      if (e.dataTransfer?.files) {
        this.handleFiles(Array.from(e.dataTransfer.files)).catch(ErrorHandler.showErrorModal)
      }
    }

    this._onFileChange = () => {
      const fileInput = this.container.querySelector('#ingestion-file-input') as HTMLInputElement
      if (fileInput.files) {
        this.handleFiles(Array.from(fileInput.files)).catch(ErrorHandler.showErrorModal)
      }
    }

    this._onCancelClick = () => {
      const cancelBtn = this.container.querySelector('#ingestion-cancel-btn') as HTMLElement
      if (cancelBtn && cancelBtn.textContent === 'Done') {
        this.resetUI()
      } else {
        window.api.invoke('extractor:cancelBatchIngestion').catch(ErrorHandler.showErrorModal)
        this.resetUI()
      }
    }

    this._onAddMoreClick = () => {
      const fileInput = this.container.querySelector('#ingestion-file-input') as HTMLInputElement
      if (fileInput) fileInput.click()
    }
  }

  public mount(): void {
    const browseBtn = this.container.querySelector('#ingestion-browse-btn')
    const dropzone = this.container.querySelector('#ingestion-dropzone') as HTMLElement
    const fileInput = this.container.querySelector('#ingestion-file-input') as HTMLInputElement
    const cancelBtn = this.container.querySelector('#ingestion-cancel-btn')
    const addMoreBtn = this.container.querySelector('#ingestion-add-more-btn')

    if (browseBtn) browseBtn.addEventListener('click', this._onBrowseClick)
    if (dropzone) {
      dropzone.addEventListener('dragover', this._onDragOver)
      dropzone.addEventListener('dragleave', this._onDragLeave)
      dropzone.addEventListener('drop', this._onDrop)
    }
    if (fileInput) fileInput.addEventListener('change', this._onFileChange)
    if (cancelBtn) cancelBtn.addEventListener('click', this._onCancelClick)
    if (addMoreBtn) addMoreBtn.addEventListener('click', this._onAddMoreClick)
  }

  public unmount(): void {
    const browseBtn = this.container.querySelector('#ingestion-browse-btn')
    const dropzone = this.container.querySelector('#ingestion-dropzone') as HTMLElement
    const fileInput = this.container.querySelector('#ingestion-file-input') as HTMLInputElement
    const cancelBtn = this.container.querySelector('#ingestion-cancel-btn')
    const addMoreBtn = this.container.querySelector('#ingestion-add-more-btn')

    if (browseBtn) browseBtn.removeEventListener('click', this._onBrowseClick)
    if (dropzone) {
      dropzone.removeEventListener('dragover', this._onDragOver)
      dropzone.removeEventListener('dragleave', this._onDragLeave)
      dropzone.removeEventListener('drop', this._onDrop)
    }
    if (fileInput) fileInput.removeEventListener('change', this._onFileChange)
    if (cancelBtn) cancelBtn.removeEventListener('click', this._onCancelClick)
    if (addMoreBtn) addMoreBtn.removeEventListener('click', this._onAddMoreClick)

    if (this.removeProgressCb) {
      this.removeProgressCb()
      this.removeProgressCb = undefined
    }
  }

  private async handleFiles(files: File[]): Promise<void> {
    const dropzone = this.container.querySelector('#ingestion-dropzone') as HTMLElement
    const progressContainer = this.container.querySelector('.ingestion-progress-container') as HTMLElement
    const footer = this.container.querySelector('#ingestion-footer') as HTMLElement
    const fileList = this.container.querySelector('#ingestion-file-list') as HTMLElement
    const cancelBtn = this.container.querySelector('#ingestion-cancel-btn') as HTMLElement

    if (cancelBtn && cancelBtn.textContent === 'Done') {
      this.resetUI()
    }

    const isAlreadyProcessing = progressContainer.style.display === 'flex' || progressContainer.style.display === 'block'
    
    if (dropzone) dropzone.style.display = 'none'
    if (progressContainer) progressContainer.style.display = 'flex'
    if (footer) footer.style.display = 'flex'

    if (!isAlreadyProcessing && fileList) {
      fileList.innerHTML = ''
    }

    const filePaths = files.map(f => f.path)
    
    try {
      const expanded = await window.api.invoke('extractor:expandDropPayload', filePaths) as { path: string, name: string, supported: boolean }[]
      
      const validPaths: string[] = []
      
      if (fileList) {
        expanded.forEach(file => {
          const li = document.createElement('li')
          if (!file.supported) {
            li.innerHTML = `<span>${this.escape(file.name)}</span> <span style="margin-left:auto; color:var(--danger, #ef4444); font-size:11px;">(Not supported)</span>`
            li.className = 'unsupported'
          } else {
            li.textContent = file.name
            li.className = 'pending'
            validPaths.push(file.path)
          }
          fileList.appendChild(li)
        })
      }

      if (validPaths.length > 0) {
        await this.startIngestion(validPaths)
      } else {
        this.updateProgress(100, 'No supported files found')
        setTimeout(() => this.resetUI(), 2500)
      }
    } catch (err) {
      console.error(err)
      this.resetUI()
      throw err
    }
  }

  private async startIngestion(filePaths: string[]): Promise<void> {
    if (this.removeProgressCb) {
      this.removeProgressCb()
    }
    
    this.removeProgressCb = window.api.extractor.onProgress((percent, status) => {
      this.updateProgress(percent, status)
      
      if (status.startsWith('Extracting ')) {
        const fileName = status.replace('Extracting ', '').replace('...', '')
        const listItems = this.container.querySelectorAll('#ingestion-file-list li')
        listItems.forEach(li => {
          if (li.textContent === fileName) {
            li.className = 'processing'
          } else if (li.className === 'processing') {
            li.className = 'done'
          }
        })
      }
    })

    try {
      const result = await window.api.extractor.startBatchIngestion(filePaths)
      
      if (result.success) {
        this.updateProgress(100, result.message || 'Batch ingestion complete!')
        setTimeout(() => {
          this.resetUI()
          this.showToast('Ingestion Successful', 'success')
        }, 1500)
      } else {
        this.resetUI()
        this.showToast('Ingestion failed: ' + (result.message || 'Unknown error'), 'error')
      }
    } catch (err) {
      console.error('Failed to start ingestion:', err)
      this.updateProgress(0, 'Error occurred')
      this.resetUI()
      throw err
    } finally {
      if (this.removeProgressCb) {
        this.removeProgressCb()
        this.removeProgressCb = undefined
      }
    }
  }

  public updateProgress(percentage: number, statusText: string): void {
    const fill = this.container.querySelector('#ingestion-progress-fill') as HTMLElement
    const text = this.container.querySelector('#ingestion-progress-text') as HTMLElement
    if (fill) fill.style.width = `${percentage}%`
    if (text) text.textContent = statusText
  }

  public resetUI(): void {
    const dropzone = this.container.querySelector('#ingestion-dropzone') as HTMLElement
    const progressContainer = this.container.querySelector('.ingestion-progress-container') as HTMLElement
    const footer = this.container.querySelector('#ingestion-footer') as HTMLElement
    const fileInput = this.container.querySelector('#ingestion-file-input') as HTMLInputElement
    
    if (progressContainer) progressContainer.style.display = 'none'
    if (dropzone) dropzone.style.display = 'flex'
    if (footer) footer.style.display = 'none'
    if (fileInput) fileInput.value = ''
    
    const cancelBtn = this.container.querySelector('#ingestion-cancel-btn') as HTMLElement
    if (cancelBtn) {
      cancelBtn.textContent = 'Cancel Processing'
      cancelBtn.classList.remove('btn-primary')
      cancelBtn.classList.add('btn-danger')
    }
  }

  public showToast(message: string, type: 'success' | 'error'): void {
    // The toast might be located in the common body of the modal
    const toast = document.querySelector('.search-modal #ingestion-toast') as HTMLElement
    if (!toast) return
    toast.textContent = message
    toast.className = `ingestion-toast toast-${type}`
    toast.style.display = 'block'
    setTimeout(() => {
      toast.style.display = 'none'
    }, 3000)
  }

  private escape(s: string): string {
    return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  }
}
