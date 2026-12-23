import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import AppRoutes from './Routes/AppRoutes'
import api from './Services/api'
import { getSession } from './Services/authSession'

const App = () => {
  const [favoriteEntries, setFavoriteEntries] = useState([])
  const [favoritesLoading, setFavoritesLoading] = useState(true)
  const [favoritesError, setFavoritesError] = useState('')
  const favoritesRequestId = useRef(0)

  const refreshFavorites = useCallback(async () => {
    const requestId = ++favoritesRequestId.current
    const session = getSession()

    setFavoriteEntries([])
    setFavoritesError('')
    if (!session) {
      setFavoritesLoading(false)
      return
    }

    setFavoritesLoading(true)
    try {
      const response = await api.get('/api/favorites')
      if (requestId !== favoritesRequestId.current) return
      if (!Array.isArray(response.data.data)) {
        throw new Error('The favorites service returned an invalid response.')
      }
      setFavoriteEntries(response.data.data)
    } catch (requestError) {
      if (requestId !== favoritesRequestId.current) return
      console.error('Favorites could not be loaded:', requestError)
      setFavoriteEntries([])
      setFavoritesError(
        requestError.response?.data?.message ||
        requestError.message ||
        'Favorites could not be loaded. Please try again.'
      )
    } finally {
      if (requestId === favoritesRequestId.current) setFavoritesLoading(false)
    }
  }, [])

  useEffect(() => {
    const handleSessionChange = () => { refreshFavorites() }
    refreshFavorites()
    window.addEventListener('farmtrade:session-changed', handleSessionChange)
    window.addEventListener('storage', handleSessionChange)
    return () => {
      favoritesRequestId.current += 1
      window.removeEventListener('farmtrade:session-changed', handleSessionChange)
      window.removeEventListener('storage', handleSessionChange)
    }
  }, [refreshFavorites])

  const onToggleFavorite = useCallback(async (animalId, shouldSave, animalSnapshot) => {
    const session = getSession()
    if (!session) throw new Error('Sign in to save or remove favorites.')

    const normalizedAnimalId = String(animalId)
    const response = shouldSave
      ? await api.post(`/api/favorites/${normalizedAnimalId}`)
      : await api.delete(`/api/favorites/${normalizedAnimalId}`)

    if (getSession()?.token !== session.token) return

    if (shouldSave) {
      const savedEntry = response.data.data
      setFavoriteEntries((currentEntries) => {
        const existingEntry = currentEntries.find((entry) => entry.animalId === normalizedAnimalId)
        const nextEntry = {
          ...savedEntry,
          animalId: normalizedAnimalId,
          animal: savedEntry.animal || animalSnapshot || existingEntry?.animal || null
        }
        return existingEntry
          ? currentEntries.map((entry) => entry.animalId === normalizedAnimalId ? nextEntry : entry)
          : [nextEntry, ...currentEntries]
      })
    } else {
      setFavoriteEntries((currentEntries) => (
        currentEntries.filter((entry) => entry.animalId !== normalizedAnimalId)
      ))
    }
    setFavoritesError('')
  }, [])

  const favorites = useMemo(() => favoriteEntries
    .filter((entry) => entry.animal?._id)
    .map((entry) => String(entry.animal._id)), [favoriteEntries])

  return (
    <AppRoutes
      favorites={favorites}
      favoritesCount={favoriteEntries.length}
      favoriteEntries={favoriteEntries}
      favoritesLoading={favoritesLoading}
      favoritesError={favoritesError}
      refreshFavorites={refreshFavorites}
      onToggleFavorite={onToggleFavorite}
    />
  )
}

export default App