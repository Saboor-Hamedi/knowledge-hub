import './km-modal.css'
import { KMSearchView } from './views/KMSearchView'
import { KMUploadView } from './views/KMUploadView'
import { KMPropertiesView } from './views/KMPropertiesView'
import { ErrorHandler } from '../../utils/error-handler'

export class KMModal {
  private container: HTMLElement
  private overlay: HTMLElement
  
  private searchView!: KMSearchView
  private uploadView!: KMUploadView
  private propertiesView!: KMPropertiesView

  // Bound listeners
  private _onOverlayClick: (e: MouseEvent) => void
  private _onKeyDown: (e: KeyboardEvent) => void

  constructor() {
    this.overlay = document.createElement('div')
    this.overlay.className = 'search-overlay'
    this.overlay.style.display = 'none'

    this.container = document.createElement('div')
    this.container.className = 'search-modal'

    this.overlay.appendChild(this.container)
    document.body.appendChild(this.overlay)

    this.render()

    this.searchView = new KMSearchView(this.container)
    this.uploadView = new KMUploadView(this.container)
    this.propertiesView = new KMPropertiesView(this.container)

    this._onOverlayClick = (e: MouseEvent) => {
      if (e.target === this.overlay) this.hide()
    }
    
    this._onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.overlay.style.display !== 'none') {
        this.hide()
      }
    }

    this.setupShellListeners()
  }

  async show(): Promise<void> {
    this.overlay.style.display = 'flex'
    
    // Mount all subviews
    this.searchView.mount()
    this.uploadView.mount()
    this.propertiesView.mount()

    const input = this.container.querySelector('#search-input') as HTMLInputElement
    if (input) setTimeout(() => input.focus(), 50)
      
    try {
      const status = await window.api.extractor.getBatchStatus()
      if (status.isProcessing) {
        this.switchView('upload', 'Upload Documents')
        
        const dropzone = this.container.querySelector('#ingestion-dropzone') as HTMLElement
        const progressContainer = this.container.querySelector('.ingestion-progress-container') as HTMLElement
        const fileList = this.container.querySelector('#ingestion-file-list') as HTMLElement

        if (dropzone) dropzone.style.display = 'none'
        if (progressContainer) progressContainer.style.display = 'flex'
        
        if (fileList) {
          fileList.innerHTML = ''
          status.queue.forEach(filePath => {
            const li = document.createElement('li')
            li.textContent = filePath.split(/[\\/]/).pop() || filePath
            li.className = 'pending'
            fileList.appendChild(li)
          })

          if (status.status.startsWith('Extracting ')) {
            const fileName = status.status.replace('Extracting ', '').replace('...', '')
            const li = document.createElement('li')
            li.textContent = fileName
            li.className = 'processing'
            fileList.insertBefore(li, fileList.firstChild)
          }
        }

        this.uploadView.updateProgress(status.percent, status.status)
      }
    } catch (err) {
      console.error('Failed to get batch status:', err)
      ErrorHandler.showErrorModal(err)
    }
  }

  async showUpload(): Promise<void> {
    await this.show()
    this.switchView('upload', 'Upload Documents')
  }

  hide(): void {
    this.overlay.style.display = 'none'
    // Clean up event listeners from views when hiding
    this.searchView.unmount()
    this.uploadView.unmount()
    this.propertiesView.unmount()
  }

  private render(): void {
    this.container.innerHTML = `
      <div class="km-sidebar">
        <div class="km-sidebar-header">
          <h3>Knowledge Hub</h3>
        </div>
        <div class="km-sidebar-menu">
          <div class="km-sidebar-item active" data-view="search">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            KMSearch
          </div>
          <div class="km-sidebar-item" data-view="upload">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            KMUpload
          </div>
          <div class="km-sidebar-item" data-view="properties">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            KMProperties
          </div>
        </div>
      </div>
      
      <div class="km-main">
        <div class="km-titlebar">
          <span class="km-titlebar__title" id="km-view-title">Search</span>
          <div class="km-titlebar__right">
            <span class="km-titlebar__hint">esc to close</span>
            <button class="km-titlebar__close" id="km-close-btn">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                <path d="M11 1L1 11M1 1l10 10"/>
              </svg>
            </button>
          </div>
        </div>

        <!-- SEARCH VIEW -->
        <div class="km-view active" id="view-search">
          <div class="km-chat-messages" id="km-chat-messages">
            <div class="km-welcome" id="km-welcome">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
              </svg>
              <p>Search your Knowledge Hub</p>
            </div>
          </div>
          <div class="km-input-bar">
            <div class="km-input-wrap">
              <textarea id="search-input" placeholder="Ask anything about your documents..." rows="1"></textarea>
              <button id="km-send" class="km-send-btn">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                </svg>
              </button>
            </div>
          </div>
        </div>

        <!-- UPLOAD VIEW -->
        <div class="km-view km-flex-col" id="view-upload">
          <div class="ingestion-body">
            <div id="ingestion-toast" class="ingestion-toast" style="display:none;"></div>
            <div class="ingestion-dropzone" id="ingestion-dropzone">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="17 8 12 3 7 8"/>
                <line x1="12" y1="3" x2="12" y2="15"/>
              </svg>
              <p>Drop files here to ingest</p>
              <span class="drop-hint">PDF, DOCX, XLSX, CSV, TXT, MD</span>
              <input type="file" id="ingestion-file-input" multiple style="display:none;" accept=".pdf,.docx,.xlsx,.csv,.txt,.md" />
              <button class="km-browse-btn" id="ingestion-browse-btn">Browse Files</button>
            </div>
            <div class="ingestion-progress-container" style="display: none;">
              <div class="ingestion-progress-header">
                <h3>Processing</h3>
                <div class="progress-bar-bg">
                  <div class="progress-bar-fill" id="ingestion-progress-fill"></div>
                </div>
                <p id="ingestion-progress-text">Starting…</p>
              </div>
              <div class="ingestion-file-list-wrapper">
                <ul id="ingestion-file-list" class="ingestion-file-list"></ul>
              </div>
            </div>
          </div>
          <div class="ingestion-modal__footer" id="ingestion-footer" style="display:none;">
            <button class="btn btn-secondary" id="ingestion-add-more-btn">Add More</button>
            <button class="btn btn-danger" id="ingestion-cancel-btn">Cancel Processing</button>
          </div>
        </div>

        <!-- PROPERTIES VIEW -->
        <div class="km-view km-flex-col" id="view-properties">
          <div class="km-properties-body">
            <div class="km-stats-card">
              <h4>Database Statistics</h4>
              <div class="km-stats-grid" id="km-stats-grid">
                <!-- populated dynamically -->
                <div class="km-stat-item">
                  <span class="km-stat-label">Total Documents</span>
                  <span class="km-stat-value">Loading...</span>
                </div>
              </div>
            </div>

            <div class="km-danger-zone">
              <h4>Danger Zone</h4>
              <p>Truncate the database in batches. This will remove all ingested documents and vector embeddings.</p>
              <button class="btn btn-danger" id="km-truncate-btn">Truncate Database</button>
              <div id="km-truncate-progress" style="display:none; margin-top: 12px; color: var(--text-soft);">
                <div class="progress-bar-bg"><div class="progress-bar-fill" id="truncate-fill"></div></div>
                <div id="truncate-text" style="font-size:12px; margin-top:4px;">Preparing...</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `
  }

  private setupShellListeners(): void {
    this.overlay.addEventListener('click', this._onOverlayClick)
    document.addEventListener('keydown', this._onKeyDown)

    const closeBtn = this.container.querySelector('#km-close-btn') as HTMLButtonElement
    if (closeBtn) closeBtn.addEventListener('click', () => this.hide())
    
    const sidebarItems = this.container.querySelectorAll('.km-sidebar-item')
    sidebarItems.forEach(item => {
      item.addEventListener('click', () => {
        const viewId = item.getAttribute('data-view')
        const title = item.textContent?.trim() || 'Knowledge Hub'
        if (viewId) this.switchView(viewId, title)
      })
    })
  }

  private switchView(viewId: string, title: string): void {
    // Update sidebar active state
    this.container.querySelectorAll('.km-sidebar-item').forEach(el => {
      el.classList.remove('active')
      if (el.getAttribute('data-view') === viewId) {
        el.classList.add('active')
      }
    })

    // Update title
    const titleEl = this.container.querySelector('#km-view-title')
    if (titleEl) titleEl.textContent = title

    // Show correct view
    this.container.querySelectorAll('.km-view').forEach(el => {
      el.classList.remove('active')
      if (el.id === 'view-' + viewId) {
        el.classList.add('active')
      }
    })

    if (viewId === 'search') {
      const input = this.container.querySelector('#search-input') as HTMLInputElement
      if (input) input.focus()
    } else if (viewId === 'properties') {
      this.propertiesView.loadProperties().catch(ErrorHandler.showErrorModal)
    }
  }
}
