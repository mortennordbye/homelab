# pyquafu ships Linux wheels for x86_64 only; build with --platform linux/amd64.
# 3.12: on 3.13 a pyquafu dependency builds from source and needs a compiler.
FROM python:3.12-slim@sha256:0f59c3b79279cf86522808185036a94dea807d1588f3c954763aeb2b380e15d6
COPY requirements.txt /tmp/
RUN pip install -q --root-user-action=ignore --no-cache-dir -r /tmp/requirements.txt
WORKDIR /work
ENTRYPOINT ["python", "shor.py"]
