// Short filtered noise bursts, rustling foliage and irregular bird calls. No audio
// context exists until the listener enables outdoor ambience with a user gesture.
export function createAmbience() {
  let context,
    master,
    wind,
    timer,
    active = false,
    night = false
  function birds() {
    if (!active) return
    if (!night) {
      const base = 2400 + Math.random() * 1400
      for (let i = 0; i < 2 + Math.random() * 2; i++) {
        const voice = context.createOscillator(),
          gain = context.createGain()
        const t = context.currentTime + i * 0.21
        voice.frequency.setValueAtTime(base * (0.87 + Math.random() * 0.15), t)
        voice.frequency.exponentialRampToValueAtTime(base * 1.3, t + 0.055)
        voice.frequency.exponentialRampToValueAtTime(base * 0.83, t + 0.14)
        gain.gain.setValueAtTime(0, t)
        gain.gain.linearRampToValueAtTime(0.045, t + 0.025)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.145)
        voice.connect(gain).connect(master)
        voice.start(t)
        voice.stop(t + 0.16)
      }
    }
    timer = setTimeout(birds, 4500 + Math.random() * 9500)
  }
  async function enable() {
    if (!context) {
      context = new AudioContext()
      master = context.createGain()
      master.gain.value = 0
      master.connect(context.destination)
      const buffer = context.createBuffer(1, context.sampleRate * 6, context.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      const noise = context.createBufferSource()
      noise.buffer = buffer
      noise.loop = true
      wind = context.createBiquadFilter()
      wind.type = 'bandpass'
      wind.frequency.value = 610
      wind.Q.value = 0.51
      const lfo = context.createOscillator(),
        depth = context.createGain()
      depth.gain.value = 240
      lfo.frequency.value = 0.089
      lfo.connect(depth).connect(wind.frequency)
      noise.connect(wind).connect(master)
      lfo.start()
      noise.start()
    }
    await context.resume()
  }
  function set(value, dark) {
    night = dark
    if (!context || value === active) return
    active = value
    clearTimeout(timer)
    master.gain.setTargetAtTime(active ? 0.16 : 0, context.currentTime, 0.18)
    if (active) {
      context.resume().catch(() => {})
      timer = setTimeout(birds, 900)
    } else timer = setTimeout(() => context?.suspend().catch(() => {}), 900)
  }
  return {
    enable,
    set,
    destroy() {
      active = false
      clearTimeout(timer)
      context?.close().catch(() => {})
    },
  }
}
