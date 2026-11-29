"""Production WSGI entrypoint for PERLNEST Clinic & AI Platform."""

import os
from backend.api import app


def main():
    host = os.environ.get("PERLNEST_HOST", "127.0.0.1")
    port = int(os.environ.get("PERLNEST_PORT", "5000"))
    threads = int(os.environ.get("PERLNEST_THREADS", "6"))

    try:
        from waitress import serve
        print(f"PERLNEST Production WSGI Server (Waitress) listening at http://{host}:{port} ({threads} threads)")
        serve(app, host=host, port=port, threads=threads)
    except ImportError:
        print(f"Waitress not installed; falling back to Flask threaded server at http://{host}:{port}")
        app.run(host=host, port=port, debug=False, use_reloader=False, threaded=True)


if __name__ == "__main__":
    main()
