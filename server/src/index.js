import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import pool from './db/pool.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/presets', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, title, musical_key AS key, bpm, chords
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

const PORT = process.env.PORT || 3001;

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`API running at http://localhost:${PORT}`);
  });
}

export default app;