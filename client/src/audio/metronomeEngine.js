import * as Tone from 'tone'


// Module-level variables keep audio state alive between React re-renders
let clickSynth = null;
let repeatEventId = null; // Stores the ID of our active beat loop so we can stop/replace it
let currentBeat = 0;      // Tracks which beat we are on (0 = beat 1, 1 = beat 2, etc.)
let beatsPerBar = 4;      // Top number of the time signature (e.g., 4 in 4/4)
let subdivision = '4n';   // Tone.js note length: '4n' = quarter note, '8n' = eighth note

/**
 * Lazily creates the percussive synth the first time we need it.
 * MembraneSynth simulates a drum/woodblock click without needing external MP3 files.
 */


function getSynth(){
    if(!clickSynth) {
        clickSynth = new Tone.MembraneSynth({
            pitchDecay: 0.008, // fast pitch drop gives a sharp, crisp "tick"
            octaves: 2,
            envelope: {
                attack: 0.001,  // instant start
                decay: 0.08, // very short click length
                sustain: 0, // holding the note (0 for not holding it)
                release: 0.05,
            },
        }).toDestination(); // connects the synth output to computer speakers
    }
    return clickSynth
}


/**
 * Splits a string like "6/8" into usable numbers and a Tone.js timing unit
 */

export function parseTimeSignature(sig) {
    const [beats, unit] = sig.split('/').map(Number)
    return {
        beatsPerBar: beats,
        subdivision: unit === 8 ? '8n' : '4n'
    }
}

/**
 * Clamps bpm safely between 40 and 240, updates Tone's global clock, and returns the cleaned number so
 * React can display the exact same value
 */


export function setMetronomeBpm(bpm) {
    const clamped = Math.min(240, Math.max(40, Math.round(Number(bpm))))
    Tone.getTransport().bpm.value = clamped
    return clamped;
}

/**
 * Schedules the repeating audio click and synchronizes the visual beat dots.
 */
function scheduleLoop(onBeat){
    const transport = Tone.getTransport() // Tone's master timeline/clock
    const draw = Tone.getDraw() // helper that syncs UI updates with audio timing

    // clear any previous loop first so we never stack two metronomes at once
    if(repeatEventId !== null){
        transport.clear(repeatEventId)
        repeatEventId = null
    }

    currentBeat = 0

    // runs this callback on every single beat (e.g, every quarter note '4n')
    repeatEventId = transport.scheduleRepeat((time) => {
        // save the current beat number before incrementing it
        const beatIndex = currentBeat

        // beat 0 (beat 1) plays a higher pitch ('G5') to accent the start of the bar
        const pitch = beatIndex === 0 ? 'G5' : 'C5'

        // trigger the click at the exact Web Audio Hardware timestamp ('time')
        getSynth().triggerAttackRelease(pitch, '32n', time)

        // schedule the react dot highlight to fire at the exact moment the sound hits
        draw.schedule(() => {
            onBeat(beatIndex)
        }, time)

        // move to the next beat and wrap back to 0 at the end of the bar (e.g., 0 -> 1 -> 2 -> 3 -> 0)
        currentBeat = (currentBeat + 1) % beatsPerBar
    }, subdivision)
}


/**
 * Unlocks browser audio and starts the metronome clock.
 */

export async function startMetronome({ bpm, timeSignature, onBeat }) {
    // Browser block sound until a user clicks something; Tone.start() unlocks Web Audio
    await Tone.start();

    const parsed = parseTimeSignature(timeSignature)
    beatsPerBar = parsed.beatsPerBar
    subdivision = parsed.subdivision

    setMetronomeBpm(bpm)
    scheduleLoop(onBeat)

    const transport = Tone.getTransport()
    if(transport.state !== 'started'){
        transport.start()
    }
}

/**
 * Changes the time signature on the fly; if already playing, restarts the beat loop cleanly.
 */

export function updateMetronomeSignature({ timeSignature, onBeat }){
    const parsed = parseTimeSignature(timeSignature)
    beatsPerBar = parsed.beatsPerBar
    subdivision = parsed.subdivision
    
    if(Tone.getTransport().state === 'started'){
        scheduleLoop(onBeat)
    }
}


/**
 * Stops the clock, removes the scheduled loop, and resets the beat counter.
 */

export function stopMetronome(){
    const transport = Tone.getTransport()

    if(repeatEventId !== null){
        transport.clear(repeatEventId)
        repeatEventId = null
    }
    if(transport.state === 'started'){
        transport.stop()
    }
    currentBeat = 0
}