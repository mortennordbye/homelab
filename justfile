# The tools run in containers, so the host needs only just and Docker.

# Portfolio site, nordbye.it
mod portfolio
# Shor's algorithm on the Quafu quantum cloud
mod shor 'quantum/shor'
# Local RAG proof of concept
mod rag 'ai/projects/local-rag-poc'

# Show all commands
default:
    @just --list --list-submodules

# Render every D2 diagram in docs/assets/diagrams to SVG
diagram:
    @for f in docs/assets/diagrams/*.d2; do \
        name=$(basename $f .d2); \
        echo ">> rendering $name"; \
        docker run --rm -v "$PWD/docs/assets/diagrams:/work" terrastruct/d2:v0.7.1 --layout elk --elk-nodeNodeBetweenLayers=35 --elk-padding="[top=25,left=25,bottom=25,right=25]" --scale 1 --pad 40 /work/$name.d2 /work/$name.svg; \
    done

# Render the GitHub social preview card to docs/assets/social-preview/social-preview.png
social-preview:
    @echo ">> rendering social preview card"
    @docker run --rm -v "$PWD/docs/assets/social-preview:/work" \
        -v "$PWD/portfolio/src/app/og-fonts:/usr/local/share/fonts/og:ro" ubuntu:24.04 bash -c '\
        apt-get update >/dev/null 2>&1 && apt-get install -y librsvg2-bin fontconfig >/dev/null 2>&1; fc-cache -f >/dev/null; \
        rsvg-convert -w 1280 -h 640 /work/source.svg -o /work/social-preview.png'
    @echo ">> upload it at Settings > General > Social preview"

# Render the repo logo to docs/assets/logo/logo.png
logo:
    @echo ">> rendering logo"
    @docker run --rm -v "$PWD/docs/assets/logo:/work" ubuntu:24.04 bash -c '\
        apt-get update >/dev/null 2>&1 && apt-get install -y imagemagick pngquant >/dev/null 2>&1; \
        convert /work/source.jpg -crop 460x460+280+300 +repage -resize 512x512 \
            \( -size 512x512 xc:black -fill white -draw "circle 256,256 256,4" \) -alpha off \
            -compose copyopacity -composite png32:/tmp/logo-raw.png; \
        pngquant --quality 70-95 --force --output /work/logo.png /tmp/logo-raw.png'

# Preview the docs site at http://localhost:4321 (same Node as .github/workflows/docs.yaml)
docs:
    @docker run --rm -it -p 4321:4321 -v "$PWD:/repo" -w /repo/docs-site node:26-alpine sh -c '\
        apk add -q git && git config --global --add safe.directory /repo && \
        npm ci --no-audit --no-fund && npm run dev'
