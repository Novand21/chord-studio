import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import pool from './db/pool.js';

const app = express();

// Allow requests from your React frontend and parse incoming JSON bodies
app.use(cors());
app.use(express.json());

// GET /api/presets — returns only the built-in starter presets
app.get('/api/presets', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, title, musical_key AS key, bpm, chords, is_preset
       FROM progressions
       WHERE is_preset = true
       ORDER BY id ASC`
    );
    res.json(rows);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to load presets from database' });
  }
});

// GET /api/progressions — returns all presets AND user-saved progressions
app.get('/api/progressions', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, title, musical_key AS key, bpm, chords, is_preset
       FROM progressions
       ORDER BY is_preset DESC, id DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to load progressions' });
  }
});
// GET /api/lessons — returns all music theory lessons from Neon PostgreSQL
app.get('/api/lessons', async (req, res) => {
  try{
    const { rows } = await pool.query('SELECT * FROM lessons ORDER BY id ASC')
    res.json(rows)
  }
  catch{
    console.error('Lessons error: ', err)
    res.status(500).json({ error: 'Failed to load lessons from database '})
  }
})


// POST /api/progressions — saves a new user-created chord progression to Neon
app.post('/api/progressions', async (req, res) => {
  try {
    const { title, key, bpm, chords } = req.body;

    // Validate incoming data before writing to PostgreSQL
    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Please enter a title for your progression.' });
    }
    if (!Array.isArray(chords) || chords.length === 0) {
      return res.status(400).json({ error: 'Add at least one chord before saving.' });
    }

    const safeBpm = Math.min(200, Math.max(40, Number(bpm) || 100));
    const safeKey = (key || chords[0] || 'C').slice(0, 10);

    const { rows } = await pool.query(
      `INSERT INTO progressions (title, musical_key, bpm, chords, is_preset)
       VALUES ($1, $2, $3, $4, false)
       RETURNING id, title, musical_key AS key, bpm, chords, is_preset`,
      [title.trim().slice(0, 100), safeKey, safeBpm, JSON.stringify(chords)]
    );

    // 201 Created tells React the new row was saved successfully
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error('Save error:', err);
    res.status(500).json({ error: 'Failed to save progression' });
  }
});

// DELETE /api/progressions/:id — deletes a user-saved progression (protects built-in presets)
app.delete('/api/progressions/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid progression ID' });
    }

    const { rowCount } = await pool.query(
      `DELETE FROM progressions
       WHERE id = $1 AND is_preset = false`,
      [id]
    );

    if (rowCount === 0) {
      return res.status(404).json({ error: 'Progression not found or cannot delete preset' });
    }

    res.json({ deletedId: id });
  } catch (err) {
    console.error('Delete error:', err);
    res.status(500).json({ error: 'Failed to delete progression' });
  }
});

const PORT = process.env.PORT || 3001;

// Run normally on localhost; Vercel skips app.listen() and handles requests directly
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`API running at http://localhost:${PORT}`);
  });
}

export default app;