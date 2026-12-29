import { useState } from 'react'
import { addMessage, deleteMessage, editMessage, visibleMessages, type VisibleMessage } from '../lib/messages'
import { LIMITS } from '../lib/state'
import { update, useAppState } from '../lib/store'
import { Flower, Ink, vars } from './art'
import { Confirm, Icon, Sheet } from './ui'

export function Messages() {
  const { messages } = useAppState()
  const [editing, setEditing] = useState<VisibleMessage | 'new' | null>(null)
  const [deleting, setDeleting] = useState<VisibleMessage | null>(null)
  const list = visibleMessages(messages)

  return (
    <>
      <h1 className="title">Kalbimden Sana 💌</h1>
      <section className="pinned">
        <Flower className="f1" />
        <Ink text="Yanında olamadığım zamanlarda bile kendine iyi bakmanı istiyorum. Bir bardak su içtiğinde bile seni düşündüğümü hatırla. İyi ki varsın sevgilim." />
      </section>
      <button className="btn wide" onClick={() => setEditing('new')}>
        <Icon name="plus" />
        Mesaj ekle
      </button>
      {list.length === 0 && <p className="empty">Listede mesaj kalmadı. Yukarıdan yeni bir tane ekleyebilirsin.</p>}
      <ul className="messages">
        {list.map((m, i) => (
          <li key={m.id} style={vars({ '--i': Math.min(i, 8) })}>
            <p className="hand">{m.text}</p>
            <div>
              <button className="icon-btn" aria-label={`Düzenle: ${m.text}`} onClick={() => setEditing(m)}>
                <Icon name="edit" />
              </button>
              <button className="icon-btn" aria-label={`Sil: ${m.text}`} onClick={() => setDeleting(m)}>
                <Icon name="trash" />
              </button>
            </div>
          </li>
        ))}
      </ul>
      {editing && <Editor target={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <Confirm
          title="Mesaj silinsin mi?"
          body={deleting.text}
          action="Sil"
          onConfirm={() => update((s) => ({ ...s, messages: deleteMessage(s.messages, deleting.id) }))}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  )
}

function Editor({ target, onClose }: { target: VisibleMessage | 'new'; onClose: () => void }) {
  const [text, setText] = useState(target === 'new' ? '' : target.text)
  return (
    <Sheet title={target === 'new' ? 'Mesaj ekle' : 'Mesajı düzenle'} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          update((s) => ({
            ...s,
            messages:
              target === 'new' ? addMessage(s.messages, text) : editMessage(s.messages, target.id, text),
          }))
          onClose()
        }}
      >
        <label htmlFor="mesaj">Mesaj</label>
        <textarea id="mesaj" rows={5} maxLength={LIMITS.message} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn wide" disabled={!text.trim()}>Kaydet</button>
      </form>
    </Sheet>
  )
}
