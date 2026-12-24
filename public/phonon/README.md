# Phonon-2 Web (vendored runtime)

These files are the prebuilt browser runtime from
[unvop/phonon-2-web](https://github.com/unvop/phonon-2-web) (Apache-2.0, see
`LICENSE` and `NOTICE`), used by NiNiExamBuddy's optional on-device microphone.

- `phonon-worker.js`, `autoselect.js`, `mic-worklet.js`
- `pkg/` (threaded), `pkg-relaxed/` (threaded + relaxed SIMD), `pkg-st/` (single-thread fallback)
- Model weights are **not** bundled. The app downloads
  `https://huggingface.co/FermionResearch/Phonon-2/resolve/main/phonon-2.bps.tar.zst`
  once into browser Cache Storage (`nini-phonon-2-model-v1`).

Model: [FermionResearch/Phonon-2](https://huggingface.co/FermionResearch/Phonon-2)
(CC BY 4.0), derived from NVIDIA Parakeet-TDT 0.6B v3 (CC BY 4.0).
Phonon-2 is English-focused; Hinglish Hindi words may be missed.
