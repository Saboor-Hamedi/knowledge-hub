import { ErrorHandler } from '../../../utils/error-handler'
import { modalManager } from '../../../components/modal/modal'

export class KMPropertiesView {
  private container: HTMLElement
  private _onTruncateClick: () => void

  constructor(container: HTMLElement) {
    this.container = container

    this._onTruncateClick = () => {
      this.handleTruncate().catch(ErrorHandler.showErrorModal)
    }
  }

  public mount(): void {
    const truncateBtn = this.container.querySelector('#km-truncate-btn') as HTMLButtonElement
    if (truncateBtn) {
      truncateBtn.addEventListener('click', this._onTruncateClick)
    }
  }

  public unmount(): void {
    const truncateBtn = this.container.querySelector('#km-truncate-btn') as HTMLButtonElement
    if (truncateBtn) {
      truncateBtn.removeEventListener('click', this._onTruncateClick)
    }
  }

  public async loadProperties(): Promise<void> {
    const grid = this.container.querySelector('#km-stats-grid')
    if (!grid) return
    grid.innerHTML = '<div class="km-stat-item"><span class="km-stat-value">Loading...</span></div>'
    
    try {
      const status = await window.api.database.getStatus()
      if (!status.connected) {
        grid.innerHTML = '<div class="km-stat-item"><span class="km-stat-value" style="color:var(--danger);">Not connected to database</span></div>'
        return
      }

      const typesHtml = Object.entries(status.by_type || {})
        .map(([type, count]) => `
          <div class="km-stat-item">
            <span class="km-stat-label">${type} Files</span>
            <span class="km-stat-value">${count}</span>
          </div>
        `).join('')

      grid.innerHTML = `
        <div class="km-stat-item">
          <span class="km-stat-label">Total Documents</span>
          <span class="km-stat-value">${status.total_docs || 0}</span>
        </div>
        <div class="km-stat-item">
          <span class="km-stat-label">Total Vector Chunks</span>
          <span class="km-stat-value">${status.total_chunks || 0}</span>
        </div>
        ${typesHtml}
      `
    } catch (err) {
      grid.innerHTML = '<div class="km-stat-item"><span class="km-stat-value" style="color:var(--danger);">Failed to load stats</span></div>'
      throw err
    }
  }

  private async handleTruncate(): Promise<void> {
    const truncateBtn = this.container.querySelector('#km-truncate-btn') as HTMLButtonElement
    const truncateProgress = this.container.querySelector('#km-truncate-progress') as HTMLElement
    const truncateFill = this.container.querySelector('#truncate-fill') as HTMLElement
    const truncateText = this.container.querySelector('#truncate-text') as HTMLElement
    
    if (!truncateBtn) return
    
    modalManager.open({
      title: 'Truncate Database',
      content: 'Are you sure you want to truncate the entire knowledge database? This action cannot be undone.',
      size: 'md',
      buttons: [
        {
          label: 'Truncate',
          variant: 'danger',
          onClick: async (m) => {
            m.close()
            await this.runTruncate(truncateBtn, truncateProgress, truncateFill, truncateText)
          }
        },
        { label: 'Cancel', variant: 'ghost', onClick: (m) => m.close() }
      ]
    })
  }

  private async runTruncate(
    truncateBtn: HTMLButtonElement, 
    truncateProgress: HTMLElement, 
    truncateFill: HTMLElement, 
    truncateText: HTMLElement
  ): Promise<void> {
    truncateBtn.disabled = true
    if (truncateProgress) truncateProgress.style.display = 'block'
    if (truncateFill) truncateFill.style.width = '0%'
    if (truncateText) truncateText.textContent = 'Preparing...'

    const unsub = window.api.database.onTruncateProgress((percent, status) => {
      if (truncateFill) truncateFill.style.width = `${percent}%`
      if (truncateText) truncateText.textContent = status
    })

    try {
      const res = await window.api.database.truncate()
      if (res.success) {
        if (truncateText) truncateText.textContent = 'Truncate complete!'
        if (truncateFill) truncateFill.style.background = '#4caf50'
        setTimeout(() => {
          if (truncateProgress) truncateProgress.style.display = 'none'
          truncateBtn.disabled = false
          if (truncateFill) truncateFill.style.background = 'var(--primary)'
          this.loadProperties().catch(ErrorHandler.showErrorModal)
        }, 2000)
      } else {
        ErrorHandler.showErrorModal(new Error('Failed to truncate: ' + res.message))
        truncateBtn.disabled = false
      }
    } catch (e) {
      truncateBtn.disabled = false
      throw e
    } finally {
      unsub()
    }
  }
}
