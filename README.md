# Chat UI

Chat UI is a local-first workspace for conversations with AI models. Connect your own providers, keep a conversation history on your device, and move between models from one interface. The project ships as a web app, with Electron desktop packages and a Capacitor Android wrapper.

## Features

- Connect OpenAI, OpenRouter, Anthropic, Google AI Studio (Gemini), Groq, Mistral, DeepSeek, or a custom OpenAI-compatible endpoint.
- Discover available models from the configured provider, enter a model ID manually when needed, and test a connection before saving it.
- Stream responses, stop generation, and return to saved conversations. The transcript follows new messages until you scroll back to read.
- Read formatted Markdown with tables, highlighted code, copyable code blocks, and math.
- Switch between light, dark, and system themes. Adjust motion and visual quality for lower-powered devices.
- Use a responsive sidebar and a lightweight, optional rotating globe.

## Getting started

Use Node.js 24 or newer and npm.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Choose **Connect a model**, select a provider, enter its API key when required, select or enter a model ID, and test the connection before saving. For a custom endpoint, enter its base URL as well.

The web app sends requests directly to the configured endpoint. The endpoint must accept requests from the app's origin. Provider access rules and browser CORS settings may affect availability. Google AI Studio and Anthropic use their native API formats. The custom option and compatible presets use the OpenAI-compatible API format.

Conversations, settings, endpoint profiles, and API keys are stored in the app's local IndexedDB. They remain in that browser or app profile and do not automatically sync between web, desktop, and Android. Clearing local app data removes them. Use a trusted device and profile when saving keys.

## Build

```sh
npm run build       # Type-check and build the web app into dist/
npm run preview     # Serve the production web build locally
npm run format      # Format project sources with Prettier
npm run format:check # Check formatting
```

### Desktop

Electron wraps the same web build. Start the desktop development session with:

```sh
npm run desktop:dev
```

Build packages on their respective operating systems:

```sh
npm run desktop:package:linux  # Debian x64 .deb
npm run desktop:package:win    # Windows x64 .msi
```

Artifacts go to `release/`. Debian packaging needs a project URL for package metadata. The build reads the GitHub Actions repository URL or the local `origin` remote. For a source archive, set `CHAT_UI_HOMEPAGE` to your project's URL before building. Windows MSI packaging runs on Windows.

### Android

Android uses Capacitor to package the web build in a native WebView and supports Android 10 (API 29) or newer. Use JDK 25 LTS and install the Android SDK with platform 37.0 and build tools 36.0.0. A later LTS JDK can be used when supported by the project’s Gradle and Android Gradle Plugin versions. Set `JAVA_HOME` to the JDK and `ANDROID_HOME` to the SDK location. See the [Gradle Java compatibility matrix](https://docs.gradle.org/current/userguide/compatibility.html) before upgrading Java.

```sh
npm run android:sync
cd android
./gradlew assembleRelease
```

On Windows, use `gradlew.bat assembleRelease`. The release APK is written to `android/app/build/outputs/apk/release/`. The default release output is unsigned and needs signing before installation or distribution. For local development, `./gradlew assembleDebug` produces an installable debug APK. Android WebView requests must also be accepted by the provider. The app currently targets Android API 36 while compiling against API 37.

## GitHub releases

The [release workflow](.github/workflows/release.yml) builds a Debian package, Windows MSI, and unsigned Android release APK when a `vX.Y.Z` or `vX.Y.Z-preview.N` tag is pushed. It checks that the tag matches the version in `package.json` and publishes the artifacts to a GitHub release after all builds succeed. Preview tags are marked as prereleases. Desktop installers are unsigned by default. Desktop packages use the Chat UI icon, product name, and Elkana Maina as the publisher or maintainer. The Windows MSI includes the app icon for its shortcuts and installed-app entry.

To release a new version:

1. Update the version in `package.json` and `package-lock.json`, for example with `npm version 0.2.0 --no-git-tag-version`.
2. Commit the changes and push the commit.
3. Create and push the matching tag.

```sh
git tag v0.2.0
git push origin v0.2.0
```

The current preview version is `0.1.0-preview.4` and the matching tag is `v0.1.0-preview.4`. Preview numbers range from 1 to 98. Windows MSI uses the numeric base version, so previews and the final release share the same MSI version.

Android reads its version from `package.json` and assigns previews lower version codes than the final release. Release APKs are unsigned, so prepare a signed build before distributing them to users.

## Project structure

| Path                         | Purpose                                                       |
| ---------------------------- | ------------------------------------------------------------- |
| `src/components/`            | Chat, provider selection, settings, and interface components  |
| `src/providers.ts`           | Provider discovery, connection checks, and response streaming |
| `src/storage.ts`             | Local IndexedDB persistence                                   |
| `src/styles.css`             | Themes, responsive layout, and component styles               |
| `assets/`                    | App icons for web and desktop packages                        |
| `electron/`                  | Desktop application entry point                               |
| `android/`                   | Capacitor Android project                                     |
| `scripts/`                   | Desktop development and release helpers                       |
| `src/assets/provider-marks/` | Bundled provider marks and attribution                        |

## Contributing

Contributions are welcome. Keep changes focused, follow the existing component structure, and use the shared theme variables for UI work. Run `npm run format`, `npm run format:check`, and `npm run build` before submitting a change. For interface changes, check both themes and a narrow viewport. Include a short description or screenshot of visible changes in your pull request.

## License

Chat UI is available under the [MIT License](LICENSE), copyright © 2026 Elkana Maina. Provider marks remain the property of their respective owners. See [asset attribution](src/assets/provider-marks/ATTRIBUTION.md) for source URLs and licenses.
