import { formatMarkdown } from '../../../utils/markdown'
import { aiProviderManager } from '../../../services/ai/provider-manager'
import { ErrorHandler } from '../../../utils/error-handler'

export class KMSearchView {
  private container: HTMLElement
  
  // Bound listeners for cleanup
  private _onInput: (e: Event) => void
  private _onKeyDown: (e: KeyboardEvent) => void
  private _onSendClick: (e: Event) => void
  private _onContainerClick: (e: MouseEvent) => void

  constructor(container: HTMLElement) {
    this.container = container

    this._onInput = () => this.handleInput()
    this._onKeyDown = (e: KeyboardEvent) => this.handleKeyDown(e)
    this._onSendClick = () => this.submitSearch()
    this._onContainerClick = (e: MouseEvent) => this.handleContainerClick(e)
  }

  public mount(): void {
    const input = this.container.querySelector('#search-input') as HTMLTextAreaElement
    const sendBtn = this.container.querySelector('#km-send') as HTMLButtonElement

    if (input) {
      input.addEventListener('input', this._onInput)
      input.addEventListener('keydown', this._onKeyDown)
    }
    if (sendBtn) {
      sendBtn.addEventListener('click', this._onSendClick)
    }
    this.container.addEventListener('click', this._onContainerClick)
  }

  public unmount(): void {
    const input = this.container.querySelector('#search-input') as HTMLTextAreaElement
    const sendBtn = this.container.querySelector('#km-send') as HTMLButtonElement

    if (input) {
      input.removeEventListener('input', this._onInput)
      input.removeEventListener('keydown', this._onKeyDown)
    }
    if (sendBtn) {
      sendBtn.removeEventListener('click', this._onSendClick)
    }
    this.container.removeEventListener('click', this._onContainerClick)
  }

  private handleInput(): void {
    const input = this.container.querySelector('#search-input') as HTMLTextAreaElement
    if (!input) return
    input.style.height = 'auto'
    input.style.height = (input.scrollHeight) + 'px'
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Enter' && !e.shiftKey) { 
      e.preventDefault()
      this.submitSearch()
    }
  }

  private submitSearch(): void {
    const input = this.container.querySelector('#search-input') as HTMLTextAreaElement
    const sendBtn = this.container.querySelector('#km-send') as HTMLButtonElement
    
    if (!input || !sendBtn) return
    const q = input.value.trim()
    if (!q) return

    if (sendBtn.disabled) return

    input.value = ''
    input.style.height = 'auto'
    sendBtn.disabled = true
    
    this.runSearch(q).catch(err => {
      ErrorHandler.showErrorModal(err)
    }).finally(() => { 
      sendBtn.disabled = false 
    })
  }

  private handleContainerClick(e: MouseEvent): void {
    if ((e.target as HTMLElement).classList.contains('km-highlight')) return
    this.container.querySelectorAll('.km-highlight.km-active').forEach(el => {
      el.classList.remove('km-active')
    })
  }

  private scrollToBottom(): void {
    const el = this.container.querySelector('#km-chat-messages') as HTMLElement
    if (el) el.scrollTop = el.scrollHeight
  }

  private addMessage(html: string, role: 'user' | 'assistant'): HTMLElement {
    const welcome = this.container.querySelector('#km-welcome') as HTMLElement
    if (welcome) welcome.style.display = 'none'

    const msgs = this.container.querySelector('#km-chat-messages') as HTMLElement
    const row = document.createElement('div')
    row.className = `km-row km-row--${role}`
    row.innerHTML = html
    msgs.appendChild(row)
    this.scrollToBottom()
    return row
  }

  private async runSearch(query: string): Promise<void> {
    this.addMessage(
      `<div class="km-bubble km-bubble--user">${this.escape(query)}</div>`,
      'user'
    )

    const thinkingRow = this.addMessage(
      `<div class="km-bubble km-bubble--assistant">
         <span class="km-dots"><span></span><span></span><span></span></span>
       </div>`,
      'assistant'
    )

    try {
      const withTimeout = <T>(p: Promise<T>, ms: number): Promise<T> =>
        Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error('Timeout')), ms))])

      const vec = await withTimeout((window as any).ragService.embed(query), 12000)
      if (!vec) throw new Error('No embedding')

      const result = await withTimeout(
        window.api.extractor.hybridSearch(query, vec, 3),
        12000
      )

      thinkingRow.remove()

      if (result?.success && result.results?.length > 0) {
        const answerBubble = this.addMessage(
          `<div class="km-bubble km-bubble--assistant km-ai-answer" style="padding-bottom: 8px;">
             <span class="km-dots"><span></span><span></span><span></span></span>
           </div>`,
          'assistant'
        )
        const answerEl = answerBubble.querySelector('.km-ai-answer') as HTMLElement

        const cardsHtml = result.results.map((res: any) => `
          <div class="km-source-card" data-path="${this.escape(res.vault_path)}">
            <div class="km-source-header">
              <span class="km-source-name">${this.highlight(res.file_name, query)}</span>
              <span class="km-source-score">${Math.round(res.similarity * 100)}%</span>
            </div>
            <div class="km-source-text">${this.highlight(res.content, query)}</div>
          </div>
        `).join('')

        this.addMessage(
          `<div class="km-bubble km-bubble--assistant" style="opacity: 0.85;">
             <div class="km-source-label">Sources Used</div>
             ${cardsHtml}
           </div>`,
          'assistant'
        )

        const contextText = result.results.map((r: any) => `[Source: ${r.file_name}]\n${r.content}`).join('\n\n---\n\n')
        const prompt = `You are a helpful knowledge assistant. Use the provided source documents to answer the user's question. 
If the documents contain relevant information, synthesize it into a clear, well-written summary paragraph. 
If the documents do not contain the answer, use your general knowledge to answer, but briefly mention that the specific answer wasn't found in the provided documents.

SOURCES:
${contextText}

USER QUESTION: ${query}`

        try {
          let fullText = ''
          for await (const chunk of aiProviderManager.streamResponse([{ role: 'user', content: prompt }])) {
            if (fullText === '') {
              answerEl.innerHTML = ''
            }
            fullText += chunk
            answerEl.innerHTML = formatMarkdown(fullText)
            this.scrollToBottom()
          }
          if (fullText.trim() === '') {
             answerEl.innerHTML = '<em>No response generated.</em>'
          }
        } catch (e: any) {
          console.error('[KM LLM]', e)
          if (answerEl.querySelector('.km-dots')) {
            answerEl.innerHTML = `<em>AI generation failed: ${this.escape(e.message)}</em>`
          } else {
            answerEl.innerHTML += `<br/><br/><em>[Connection interrupted: ${this.escape(e.message)}]</em>`
          }
          throw e
        }
      } else {
        this.addMessage(
          `<div class="km-bubble km-bubble--assistant">No relevant documents found for that query.</div>`,
          'assistant'
        )
      }
    } catch (err) {
      console.error('[KM Search]', err)
      thinkingRow.remove()
      this.addMessage(
        `<div class="km-bubble km-bubble--assistant km-bubble--error">Search failed. Check your database connection.</div>`,
        'assistant'
      )
      throw err
    }
  }

  private escape(s: string): string {
    return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  }

  private highlight(text: string, query: string): string {
    const safe = this.escape(text)
    if (!query.trim()) return safe

    const stopWords = new Set(['is', 'are', 'am', 'was', 'were', 'be', 'been', 'being', 'a', 'an', 'the', 'and', 'but', 'or', 'for', 'nor', 'on', 'at', 'to', 'from', 'by', 'with', 'what', 'who', 'whom', 'where', 'when', 'why', 'how', 'which', 'in', 'of', 'this', 'that', 'these', 'those'])
    const words = query.trim()
      .split(/\s+/)
      .filter(w => w.length > 1 && !stopWords.has(w.toLowerCase()))
      .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\$&'))

    if (!words.length) return safe

    const pattern = new RegExp(`\\b(${words.join('|')})\\b`, 'gi')
    return safe.replace(pattern, '<mark class="km-highlight km-active">$1</mark>')
  }
}
