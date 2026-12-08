[plugin:vite:esbuild] Transform failed with 1 error:
B:/electron/knowledgeHub/src/renderer/src/knm/components/KMModal.ts:112:32: ERROR: Syntax error "`"
B:/electron/knowledgeHub/src/renderer/src/knm/components/KMModal.ts:112:32
Syntax error "`"
110 |  
111 |    private render(): void {
112 |      this.container.innerHTML = \`
    |                                  ^
113 |        <div class="km-sidebar">
114 |          <div class="km-sidebar-header">


on deleting the data from [KMModal.ts](file;file:///b:/electron/knowledgeHub/src/renderer/src/knm/components/KMModal.ts) why it has that window alert? why dont you call our own  confirmmodal? if we dont have one just create, i am sure we have, use the one we use on the note delete 