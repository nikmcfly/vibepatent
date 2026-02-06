import { useState, useEffect, useRef, memo } from 'react'
import type { Project } from '../types'

const ProjectListItem = memo(function ProjectListItem({
  project,
  dotClass,
  timeAgo,
  onSelect,
  onDelete,
  onRename
}: {
  project: Project
  dotClass: string
  timeAgo: string
  onSelect: () => void
  onDelete: () => void
  onRename: (newName: string) => void
}) {
  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState(project.name)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isEditing])

  const handleSubmit = () => {
    const trimmed = editName.trim()
    if (trimmed && trimmed !== project.name) {
      onRename(trimmed)
    }
    setIsEditing(false)
  }

  return (
    <div
      className="project-item"
      onClick={onSelect}
      style={{
        padding: '10px 12px',
        background: 'var(--bg-elevated)',
        borderRadius: '10px',
        cursor: 'pointer',
        marginBottom: '6px',
        transition: 'all 0.15s',
        border: '1px solid var(--border-subtle)'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'var(--accent)'
        e.currentTarget.style.background = 'var(--bg-hover)'
        const deleteBtn = e.currentTarget.querySelector('.delete-btn') as HTMLElement
        const timeEl = e.currentTarget.querySelector('.time-ago') as HTMLElement
        if (deleteBtn) deleteBtn.style.display = 'flex'
        if (timeEl) timeEl.style.display = 'none'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'var(--border-subtle)'
        e.currentTarget.style.background = 'var(--bg-elevated)'
        const deleteBtn = e.currentTarget.querySelector('.delete-btn') as HTMLElement
        const timeEl = e.currentTarget.querySelector('.time-ago') as HTMLElement
        if (deleteBtn) deleteBtn.style.display = 'none'
        if (timeEl) timeEl.style.display = 'block'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
        <span className={`status-dot ${dotClass}`} />
        {isEditing ? (
          <input
            ref={inputRef}
            type="text"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            onBlur={handleSubmit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSubmit()
              if (e.key === 'Escape') {
                setEditName(project.name)
                setIsEditing(false)
              }
            }}
            onClick={(e) => e.stopPropagation()}
            style={{
              flex: 1,
              fontSize: '13px',
              fontWeight: 500,
              background: 'var(--bg-base)',
              border: '1px solid var(--accent)',
              borderRadius: '4px',
              padding: '2px 6px',
              color: 'var(--text-primary)',
              outline: 'none'
            }}
          />
        ) : (
          <div
            onDoubleClick={(e) => {
              e.stopPropagation()
              setEditName(project.name)
              setIsEditing(true)
            }}
            title="Double-click to rename"
            style={{
              fontSize: '13px',
              fontWeight: 500,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              flex: 1
            }}
          >
            {project.name}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginLeft: '18px' }}>
        <div className="time-ago" style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
          {timeAgo}
        </div>
        <button
          className="delete-btn"
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
          style={{
            display: 'none',
            padding: '2px 8px',
            background: 'transparent',
            border: 'none',
            borderRadius: '4px',
            color: 'var(--text-tertiary)',
            fontSize: '10px',
            cursor: 'pointer',
            alignItems: 'center',
            gap: '4px'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = 'var(--error)'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = 'var(--text-tertiary)'
          }}
        >
          Delete
        </button>
      </div>
    </div>
  )
})

export default ProjectListItem
