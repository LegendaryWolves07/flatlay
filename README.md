# Flatlay

Plan outfits by laying your clothes out on screen, before buying them or trying them on.

A web app that installs on an iPhone Home Screen, works on a Mac, and works offline. Clothes, photos and outfits are stored only on the device (IndexedDB). There is no account, server or tracking, and the published page's security policy blocks it from contacting any other address.

## Run it

```
npm install
npm run dev        # development
npm run build      # type-check and production build, into dist/
npm test           # logic, storage and backup tests
npm run e2e        # browser tests against the production build (run build first)
```

`ENGINE=chromium npm run e2e` runs the iPhone and Mac browser tests in Chromium instead of WebKit.

## How it fits together

- `src/lib` is plain logic with no browser dependencies: sorting, canvas geometry, shuffle, swap, buy check, colour naming, mask clean-up, and the backup format.
- `src/images` turns a photo into a cutout. `worker.ts` runs the model off the main thread.
- `src/db.ts` and `src/store.ts` hold the data. Writes reach the device before the screen updates.
- `src/ui` is the interface.
- A backup is a `.zip` holding `manifest.json` and every picture, each with a SHA-256 that is checked before anything is replaced.

## Credits

- Background removal: [U-2-Net](https://github.com/xuebinqin/U-2-Net) (small model, Apache-2.0), ONNX file from [rembg](https://github.com/danielgatis/rembg) (MIT), run with [ONNX Runtime Web](https://onnxruntime.ai) (MIT).
- Typeface: [Archivo](https://github.com/Omnibus-Type/Archivo) (OFL-1.1).
- Test photos in `e2e/fixtures`: [clothing-dataset-small](https://github.com/alexeygrigorev/clothing-dataset-small), free for any use.
- Sample clothes are drawn in `src/samples.ts`.
