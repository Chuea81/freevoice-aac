# Contributing Translations to FreeVoice

Thank you for helping FreeVoice reach more languages and communities! Translation is one of the most impactful ways to contribute.

## Translation Status

| Language | Status | Translator |
|----------|--------|-----------|
| English | ✅ Complete | Shellcraft Labs |
| Polish | ⏳ In Progress | Proterra |
| Spanish | ⏳ In Progress | darkbluedeath |
| German | ⏳ In Progress | Cybergeneric |

## Spanish AAC review

Mike has connected a Spanish contributor to the repository. The review covers the [285 pilot entries](docs/aac-review/access/spanish.csv) on 13 boards, including the first 24 picture positions. Run the local review build with `npm run review:pictures`. Record the revision used. Review remains open until someone fluent in Spanish has checked the actual words and heard the voice.

### Guía para la revisión

Para comparar los dibujos sin conexión, ejecuta `npm run review:pictures` después de instalar las dependencias. Abre `review-results/bilingual/index.html` en el navegador y elige **Español**. El archivo es para revisión privada. No guarda tus respuestas ni reproduce la voz.

Al elegir **En prueba** verás las 24 casillas iniciales. Elige **Todas** para buscar entre las 285. Abre «Beber» (`default-54`) para comparar la muestra con el emoji actual. Prueba los tamaños de 48, 96 y 128 píxeles. En los botones de navegación se indica qué tablero se abre. Las posiciones de esta pantalla empiezan en 1. Usa el ID para consultar la [hoja de trabajo](docs/aac-review/access/spanish.csv) y comprueba el audio en la aplicación.

1. Empieza por las 24 casillas de la prueba. Usa el identificador de cada casilla para localizarla en la hoja de 285 entradas. Indica la variedad de español y la voz que has probado. No incluyas datos personales.
2. Compara el dibujo, el texto del botón, la palabra que se añade a la oración y lo que se oye al pulsarlo. Pueden ser diferentes. En Inicio y en Frases rápidas, busca «Ayuda» y comprueba si «Necesito ayuda» suena natural.
3. Compara «Frío» con «Resfriado», «Duele» con «Me dolió» y los dos usos de «No». Prueba «Inhalador», «Oxígeno» y «Falta de aire». Anota si el dibujo sugiere otra cosa o si una frase cambia el significado.
4. Busca una palabra, forma una frase y vuelve al inglés. Comprueba las posiciones, los enlaces entre tableros y el mensaje que ya habías creado. Señala cualquier palabra que siga en inglés.
5. Para cada cambio, indica el ID, el texto actual, tu propuesta y el motivo. Distingue un problema de pronunciación de uno de traducción. Si no pudiste probar algo, déjalo pendiente. Usa ejemplos inventados.

En Ajustes → Pantalla, comprueba «Aspecto del tablero», «Clásico» y «Océano». Cambia de aspecto con una frase a medio escribir. Comprueba que se conserva el mensaje y que puedes volver a la opción anterior. Anota si alguna palabra se corta o cambia de lugar.

En la aplicación, elige «Mi perfil». Revisa los nombres de los campos, los avisos de privacidad y la salida sin guardar. Prueba el buscador y el editor de botones. Compara el nombre del botón con la frase que se oye. En un perfil de prueba, pulsa un símbolo y escribe unas palabras. En «Reemplazar todo», verifica la copia de seguridad descargada. Comprueba que se entiende el aviso «Se borrarán el mensaje actual y el borrador escrito». Si has activado el PIN en ese perfil de prueba, pulsa «Reemplazar todo» y revisa el título «Se requiere el PIN» y la instrucción «Introduce tu PIN para confirmar esta acción». Cancela sin introducir el PIN. Pulsa «Cancelar» en el aviso y comprueba que se conservan el símbolo y las palabras. Anota las etiquetas que sigan en inglés, especialmente al grabar audio o elegir una imagen.

Edit [board vocabulary](src/data/spanishVocabulary.ts) by its existing numeric ID. Edit [interface wording](src/i18n/locales/es.json) by its existing key. Review the picture switch, the confirmation and retry messages, and future adult avatar filters in context. Keep personal captions and recorded speech intact. Use a working copy of the worksheet and leave the generated template blank. Record the button ID, the words you saw and heard, the device and the correction you suggest. Omit personal details.

## How to Translate

### 1. Find Translation Files

All translation files are in [`src/i18n/locales/`](src/i18n/locales/).

Each language has a JSON file:
- `en.json` — English (complete)
- `pl.json` — Polish (coming soon)
- `es.json` — Spanish interface available, fluent review in progress
- `de.json` — German (coming soon)

### 2. Start a Translation

If your language isn't listed yet:

1. **Copy the English file** — Start with a copy of `src/i18n/locales/en.json`
2. **Name it correctly** — Use the ISO 639-1 code (e.g., `fr.json` for French, `pt.json` for Portuguese)
3. **Translate each string** — Every `"key": "value"` pair needs a translation

Example:
```json
{
  "speech.speak": "Speak",
  "speech.clear": "Clear",
  "speech.type": "Type"
}
```

### 3. Translation Guidelines

**Tone:** Friendly, clear, accessible to children and caregivers.

**Keep it concise:** Labels and buttons should be short (under 30 characters when possible).

**Context matters:** The key name tells you where the string appears (e.g., `nav.home` = navigation, `speech.speak` = speech bar).

**Don't translate brand names:** "FreeVoice" stays as "FreeVoice" in all languages.

**Handle special characters:** Make sure emoji and special characters are preserved.

### 4. Submit Your Translation

1. **Fork the repository** at https://github.com/Chuea81/freevoice-aac
2. **Create a new branch** for your language: `git checkout -b translate/polish`
3. **Add or update the translation file** in `src/i18n/locales/`
4. **Commit with a clear message:** `Add Polish translation` or `Improve Polish translation`
5. **Push to your fork:** `git push origin translate/polish`
6. **Create a Pull Request** — Describe which language you translated and any notes

### 5. Review Process

- Team will review for accuracy and tone
- May request adjustments for clarity or consistency
- Once approved, your translation goes live in the next release

## Translation Coverage

Your translation covers:

- ✅ All UI labels (buttons, menus, settings)
- ✅ Navigation labels (Home, Food, Feelings, etc.)
- ✅ Speech settings and controls
- ✅ Accessibility labels
- ✅ Error messages and confirmations

## Getting Listed as a Contributor

After your translation is merged:

1. Translator credit will be added to this file
2. You'll be listed in the app's **About → Contributors** page
3. GitHub shows you as a project contributor

## Questions?

See a translation issue? Found a typo? Open an issue on GitHub or submit a PR with corrections.

Thank you for making FreeVoice accessible in your language! 🌍

---

**FreeVoice AAC** — Every child deserves to communicate.
