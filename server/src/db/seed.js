import 'dotenv/config'

import pool from './pool.js'


const starterPresets = [
    { title: 'Pop Axis', key: 'C', bpm: 100, chords: ['C', 'G', 'Am', 'F'] },
    { title: 'Jazz ii-V-I', key: 'C', bpm: 110, chords: ['Dm7', 'G7', 'Cmaj7', 'A7'] },
    { title: 'Emotional Ballad', key: 'Am', bpm: 78, chords: ['Am', 'F', 'C', 'G'] },
    { title: '12-Bar Blues (Short)', key: 'A', bpm: 96, chords: ['A7', 'D7', 'E7', 'A7'] },
]

const starterLessons = [
    {
        slug: 'major-and-minor-triads',
        category: 'Chords',
        title: 'Major & Minor Triads',
        summary: 'How three notes stack together to sound bright or melancholic.',
        content:
        'A triad is a three-note chord built from a root, a third, and a fifth. A major triad uses a major third (4 semitones) plus a minor third (3 semitones), creating a bright sound like C-E-G. Lowering the middle note by one semitone turns it into a minor triad (C-Eb-G).',
        example_chords: ['C', 'Cm', 'G', 'Gm'],
    },
    {
        slug: 'seventh-chords',
        category: 'Chords',
        title: 'Adding Color with 7th Chords',
        summary: 'Why jazz, R&B, and lo-fi tracks love Maj7, m7, and Dominant 7 chords.',
        content:
        'Adding a fourth note seven scale degrees above the root gives a triad richer harmony. Major 7th chords (Cmaj7) feel dreamy and warm, minor 7th chords (Dm7) feel smooth, and dominant 7th chords (G7) create tension that wants to resolve home.',
        example_chords: ['Cmaj7', 'Dm7', 'G7'],
    },
    {
        slug: 'pop-progressions',
        category: 'Progressions',
        title: 'Why I–V–vi–IV Works Everywhere',
        summary: 'Understanding Roman numerals and why hundreds of hit songs share four chords.',
        content:
        'Roman numerals label chords by their position in a key—uppercase for major, lowercase for minor. In the key of C major, I–V–vi–IV translates to C–G–Am–F, smoothly balancing stability (I), tension (V), emotion (vi), and lift (IV).',
        example_chords: ['C', 'G', 'Am', 'F'],
    },
]


async function seed(){
    try{
        await pool.query(
            `CREATE TABLE IF NOT EXISTS progressions (
                id SERIAL PRIMARY KEY,
                title VARCHAR(100) NOT NULL,
                musical_key VARCHAR(10) NOT NULL DEFAULT 'C',
                bpm INTEGER NOT NULL DEFAULT 100,
                chords JSONB NOT NULL,
                is_preset BOOLEAN NOT NULL DEFAULT FALSE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );`
        )
        await pool.query(`
            CREATE TABLE IF NOT EXISTS lessons (
                id SERIAL PRIMARY KEY,
                slug VARCHAR(100) UNIQUE NOT NULL,
                category VARCHAR(50) NOT NULL,
                title VARCHAR(150) NOT NULL,
                summary TEXT NOT NULL,
                content TEXT NOT NULL,
                example_chords JSONB NOT NULL
            );`
        );

        const { rows } = await pool.query(
            'SELECT COUNT(*) FROM progressions WHERE is_preset = true'
        )
        if (Number(rows[0].count) === 0){
            for (const preset of starterPresets){
                await pool.query(
                    `INSERT INTO progressions (title, musical_key, bpm, chords, is_preset)
                    VALUES ($1, $2, $3, $4, true)`,
                    [preset.title, preset.key, preset.bpm, JSON.stringify(preset.chords)]
                )
            }
            console.log('Inserted starter chord presets.')
        }
        for (const lesson of starterLessons) {
            await pool.query(
                `INSERT INTO lessons (slug, category, title, summary, content, example_chords)
                VALUES ($1, $2, $3, $4, $5, $6)
                ON CONFLICT (slug) DO NOTHING`,
                [
                lesson.slug,
                lesson.category,
                lesson.title,
                lesson.summary,
                lesson.content,
                JSON.stringify(lesson.example_chords),]
            );
        }
        console.log("Database tables and starter data are ready!")
    }
    catch(err){
        console.error('Seed failed:', err)
    }
    finally {
        await pool.end()
    }
}

seed();