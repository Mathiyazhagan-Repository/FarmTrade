import { useCallback, useEffect, useState } from 'react'
import { Pencil, Plus, ToggleLeft, ToggleRight } from 'lucide-react'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'
import { EmptyState, ErrorState } from '../../Components/UI/Feedback'

const CategoryManagement = () => {
  const [categories, setCategories] = useState([])
  const [editingId, setEditingId] = useState('')
  const [formData, setFormData] = useState({ name: '', breeds: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadCategories = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/api/categories/admin')
      setCategories(response.data.data)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Categories could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadCategories()
  }, [loadCategories])

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((current) => ({ ...current, [name]: value }))
  }

  const resetForm = () => {
    setEditingId('')
    setFormData({ name: '', breeds: '' })
    setError('')
  }

  const handleEdit = (category) => {
    setEditingId(category._id)
    setFormData({ name: category.name, breeds: (category.breeds || []).join(', ') })
    setError('')
    setNotice('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const payload = {
      name: formData.name.trim(),
      breeds: formData.breeds.split(',').map((breed) => breed.trim()).filter(Boolean),
    }

    try {
      setSaving(true)
      setError('')
      const response = editingId
        ? await api.put(`/api/categories/${editingId}`, payload)
        : await api.post('/api/categories', payload)
      setNotice(response.data.message)
      resetForm()
      await loadCategories()
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Category could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (category) => {
    try {
      setError('')
      const response = await api.put(`/api/categories/${category._id}`, { active: !category.active })
      setCategories((current) => current.map((item) => item._id === category._id ? response.data.data : item))
      setNotice(response.data.message)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Category status could not be changed.')
    }
  }

  return (
    <div className="page-shell category-management-page">
      <header className="page-heading">
        <div>
          <p className="section-kicker">Administration</p>
          <h1>Categories and breeds</h1>
          <p>Update the options buyers and listing managers use across the marketplace.</p>
        </div>
      </header>
      {notice && <p className="auth-notice" role="status">{notice}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}

      <section className="category-editor-card" aria-labelledby="category-editor-heading">
        <h2 id="category-editor-heading">{editingId ? 'Edit category' : 'Add a category'}</h2>
        <form className="form-grid" onSubmit={handleSubmit}>
          <FormField id="category-name" label="Category name">
            <input id="category-name" className="form-control" name="name" value={formData.name} onChange={handleChange} maxLength={80} required />
          </FormField>
          <FormField id="category-breeds" label="Breeds" hint="Separate breed names with commas.">
            <textarea id="category-breeds" className="form-control" name="breeds" value={formData.breeds} onChange={handleChange} maxLength={3000} />
          </FormField>
          <div className="form-grid-full form-actions">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Save category' : <><Plus size={17} aria-hidden="true" /> Add category</>}
            </Button>
            {editingId && <Button type="button" variant="secondary" onClick={resetForm}>Cancel</Button>}
          </div>
        </form>
      </section>

      <section className="category-management-list" aria-label="Existing categories">
        {loading ? <p role="status">Loading categories…</p> : error && categories.length === 0 ? (
          <ErrorState description={error} onRetry={loadCategories} />
        ) : categories.length === 0 ? (
          <EmptyState title="No categories yet" description="Add a category to make it available to listing managers." />
        ) : (
          categories.map((category) => (
            <article className={`category-management-card${category.active ? '' : ' is-inactive'}`} key={category._id}>
              <div>
                <h3>{category.name}</h3>
                <p>{category.breeds.length ? category.breeds.join(', ') : 'No breed options added'}</p>
                {!category.active && <span className="inbox-status inbox-status-closed">Inactive</span>}
              </div>
              <div className="category-management-actions">
                <Button type="button" variant="secondary" onClick={() => handleEdit(category)}>
                  <Pencil size={16} aria-hidden="true" /> Edit
                </Button>
                <Button type="button" variant="ghost" onClick={() => toggleActive(category)} aria-label={`${category.active ? 'Deactivate' : 'Activate'} ${category.name}`}>
                  {category.active ? <ToggleRight size={19} aria-hidden="true" /> : <ToggleLeft size={19} aria-hidden="true" />}
                  {category.active ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  )
}

export default CategoryManagement
