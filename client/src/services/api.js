
// Reads your backend URL from client/.env
const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/$/, '');


// Fetch all built-in presets and user-saved progressions
export async function fetchProgressions(){
    const res = await fetch(`${API_BASE}/api/progressions`)
    if(!res.ok) throw new Error('Failed to load progressions')
    return res.json()
}

// Send a new progression to Express to save in Neon PostgreSQL
export async function saveProgression(payload){
    const res = await fetch(`${API_BASE}/api/progressions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })

    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Failed to save progression')
    return data
}

// Delete user-saved progression by its database ID
export async function deleteProgression(id){
    const res = await fetch(`${API_BASE}/api/progressions/${id}`, {
    method: 'DELETE',
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Failed to delete progression')
    return data
}

// Fetch all music theory lessons from Express/Neon
export async function fetchLessons(){
    const res = await fetch(`${API_BASE}/api/lessons`)
    if (!res.ok) throw new Error('Failed to load lessons');
    return res.json();
}

