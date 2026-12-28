import { useCallback, useEffect, useRef, useState } from 'react'
import { AzureDocsSection } from '../components/AzureDocsSection'
import { Footer } from '../components/Footer'
import { Navbar } from '../components/Navbar'
import { useAuth } from '../context/AuthContext'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8081').replace(
  /\/+$/,
  ''
)

function formatSize(bytes) {
  if (bytes == null || Number.isNaN(Number(bytes))) return '-'
  const size = Number(bytes)
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(2)} MB`
}

function formatDate(value) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}

function getErrorMessage(payload, fallback) {
  return payload?.message || payload?.detail || fallback
}

export function DocumentsPage() {
  const { token } = useAuth()
  const fileInputRef = useRef(null)
  const uploadSectionRef = useRef(null)

  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  const [selectedFile, setSelectedFile] = useState(null)
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)
  const [viewingDoc, setViewingDoc] = useState(null)
  const toastTimerRef = useRef(null)

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type })
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToast(null), 3000)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  const fetchDocuments = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${API_BASE_URL}/documents`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(getErrorMessage(body, 'Failed to load documents.'))
      }
      setDocuments(Array.isArray(body?.data) ? body.data : [])
    } catch (err) {
      setError(err.message || 'Failed to load documents.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    if (token) fetchDocuments()
  }, [token, fetchDocuments])

  const scrollToUpload = () => {
    uploadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => fileInputRef.current?.focus(), 350)
  }

  const handleUpload = async (e) => {
    e.preventDefault()
    setError('')

    if (!selectedFile) {
      setError('Please choose a PDF or TXT file.')
      return
    }
    const lowerName = selectedFile.name.toLowerCase()
    if (!lowerName.endsWith('.pdf') && !lowerName.endsWith('.txt')) {
      setError('Only PDF and TXT files are supported.')
      return
    }
    if (selectedFile.size > 10 * 1024 * 1024) {
      setError('Document must not exceed 10 MB.')
      return
    }

    const trimmedDesc = description.trim()
    if (trimmedDesc.length < 3) {
      setError('Description must be at least 3 characters.')
      return
    }

    const formData = new FormData()
    formData.append('file', selectedFile)
    formData.append('document_description', trimmedDesc)

    setUploading(true)
    try {
      const res = await fetch(`${API_BASE_URL}/documents/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(getErrorMessage(body, 'Document upload failed.'))
      }

      if (body?.data) {
        setDocuments((prev) => [body.data, ...prev])
      } else {
        await fetchDocuments()
      }

      showToast(body?.message || 'Document uploaded and indexed successfully.', 'success')
      setSelectedFile(null)
      setDescription('')
      if (fileInputRef.current) fileInputRef.current.value = ''
    } catch (err) {
      setError(err.message || 'Document upload failed.')
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (documentId) => {
    setError('')
    setDeletingId(documentId)
    try {
      const res = await fetch(`${API_BASE_URL}/documents/${documentId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(getErrorMessage(body, 'Document deletion failed.'))
      }

      setDocuments((prev) => prev.filter((doc) => doc.document_id !== documentId))
      if (viewingDoc?.document_id === documentId) setViewingDoc(null)
      showToast(body?.message || 'Document deleted successfully.', 'delete')
    } catch (err) {
      setError(err.message || 'Document deletion failed.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-[#07101F] via-[#0B1628] to-[#1B3A63] text-[#0B1628]">
      <Navbar variant="dark" />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Azure Documents</h1>
            <p className="mt-1 text-sm text-[#CBD5E1]">
              View, upload, and delete knowledge base files hosted on Azure Blob Storage.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={fetchDocuments}
              disabled={loading}
              className="rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-60"
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={scrollToUpload}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-semibold text-[#0B1628] shadow-md transition hover:-translate-y-0.5 hover:bg-[#F5F7FA] hover:shadow-lg active:translate-y-0"
            >
              <span aria-hidden="true" className="text-sm leading-none">
                +
              </span>
              Upload Document
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              className="text-red-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading ? (
          <section className="rounded-2xl border border-[#E2E7EE] bg-white p-10 text-center text-sm text-[#475D7A] shadow-sm">
            Loading documents from server...
          </section>
        ) : (
          <AzureDocsSection
            documents={documents}
            onView={(doc) => setViewingDoc(doc)}
            onDelete={handleDelete}
          />
        )}

        <section
          ref={uploadSectionRef}
          className="rounded-2xl border border-[#E2E7EE] bg-white p-6 shadow-sm"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-[#0B1628]">Upload New Document</h2>
              <p className="mt-0.5 text-xs text-[#475D7A]">
                Add a `.pdf` or `.txt` file to host on Azure Blob Storage and index for search.
              </p>
            </div>
            <span className="rounded-full border border-[#E2E7EE] bg-[#F5F7FA] px-3 py-1 text-[11px] font-medium text-[#475D7A]">
              Max 10 MB
            </span>
          </div>

          <form
            onSubmit={handleUpload}
            className="grid gap-4 md:grid-cols-[1fr_1.4fr_auto] md:items-end"
          >
            <div>
              <label htmlFor="doc-file" className="mb-1.5 block text-xs font-semibold text-[#0B1628]">
                File (.pdf / .txt)
              </label>
              <input
                id="doc-file"
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt"
                disabled={uploading}
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] || null)
                  setError('')
                }}
                className="block w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-xs text-[#0B1628] file:mr-3 file:rounded-md file:border-0 file:bg-[#0B1628] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white hover:file:bg-[#1B3A63] disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="doc-desc" className="mb-1.5 block text-xs font-semibold text-[#0B1628]">
                Description
              </label>
              <input
                id="doc-desc"
                type="text"
                required
                minLength={3}
                maxLength={500}
                disabled={uploading}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary of what this document covers"
                className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3.5 py-2 text-sm text-[#0B1628] outline-none transition focus:border-[#1B3A63] disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={uploading}
              className="rounded-lg bg-gradient-to-r from-[#0B1628] to-[#1B3A63] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 disabled:opacity-60"
            >
              {uploading ? 'Uploading...' : 'Upload'}
            </button>
          </form>
        </section>
      </main>

      {viewingDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07101F]/75 px-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-white shadow-2xl">
            <div className="bg-gradient-to-r from-[#07101F] via-[#0B1628] to-[#1B3A63] p-6 text-white">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-xs font-bold uppercase">
                    {viewingDoc.document_name.split('.').pop()}
                  </div>
                  <div className="min-w-0">
                    <span className="inline-flex rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase">
                      {viewingDoc.document_status}
                    </span>
                    <h3 className="mt-1.5 break-all text-base font-semibold">
                      {viewingDoc.document_name}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingDoc(null)}
                  aria-label="Close modal"
                  className="rounded-lg px-2 py-1 text-sm text-[#CBD5E1] transition hover:bg-white/10 hover:text-white"
                >
                  ✕
                </button>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#CBD5E1]">
                {viewingDoc.document_description || 'No description provided.'}
              </p>
            </div>

            <div className="space-y-4 p-6">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">File Size</p>
                  <p className="mt-1 font-semibold text-[#0B1628]">
                    {formatSize(viewingDoc.document_size)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Container</p>
                  <p className="mt-1 truncate font-mono font-semibold text-[#1B3A63]">
                    {viewingDoc.document_container_name || '-'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Uploaded By</p>
                  <p className="mt-1 font-semibold text-[#0B1628]">
                    {viewingDoc.uploaded_by?.username || '-'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Uploaded At</p>
                  <p className="mt-1 font-semibold text-[#0B1628]">
                    {formatDate(viewingDoc.uploaded_at)}
                  </p>
                </div>
              </div>

              {viewingDoc.document_hosted_url && (
                <div className="rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] p-3.5">
                  <p className="text-[11px] font-medium text-[#64748B]">Azure Blob URL</p>
                  <p className="mt-1 break-all font-mono text-[11px] text-[#1B3A63]">
                    {viewingDoc.document_hosted_url}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                {viewingDoc.document_hosted_url && (
                  <a
                    href={viewingDoc.document_hosted_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-gradient-to-r from-[#0B1628] to-[#1B3A63] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95"
                  >
                    Open Document
                  </a>
                )}
                <button
                  type="button"
                  disabled={deletingId === viewingDoc.document_id}
                  onClick={() => handleDelete(viewingDoc.document_id)}
                  className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                >
                  {deletingId === viewingDoc.document_id ? 'Deleting...' : 'Delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setViewingDoc(null)}
                  className="rounded-lg border border-[#E2E7EE] bg-white px-4 py-2 text-xs font-semibold text-[#0B1628] transition hover:bg-[#F5F7FA]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed right-5 bottom-5 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 text-xs font-semibold shadow-xl ${
            toast.type === 'delete'
              ? 'border-red-300 bg-red-50 text-red-800'
              : 'border-emerald-300 bg-emerald-50 text-emerald-800'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              toast.type === 'delete' ? 'bg-red-600' : 'bg-emerald-600'
            }`}
          />
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 opacity-70 transition hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      <Footer variant="dark" />
    </div>
  )
}
