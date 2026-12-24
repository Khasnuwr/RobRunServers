"""Run the tracker and the scheduled API updater locally with Python 3.10+."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import threading
import time
import webbrowser

from tools.update import OUTPUT, refresh

INTERVAL = 600


class TrackerHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)


def first_delay():
    try:
        when = json.loads(OUTPUT.read_text(encoding='utf-8'))['fetched']
        age = time.time() - when
        return INTERVAL - age if 0 <= age < INTERVAL else 0
    except (KeyError, ValueError, TypeError, OSError, OverflowError):
        return 0


def run_updates(stop):
    delay = first_delay()
    while not stop.wait(delay):
        started = time.monotonic()
        try:
            print("Collecting NA and EU server details. This can take a few minutes.", flush=True)
            refresh()
        except Exception as exc:
            print(f"Update failed. Keeping the previous list. {exc}", flush=True)
        delay = max(0, INTERVAL - (time.monotonic() - started))


def main():
    handler = partial(TrackerHandler, directory=str(OUTPUT.parent))
    try:
        server = ThreadingHTTPServer(('127.0.0.1', 8765), handler)
    except OSError:
        server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    stop = threading.Event()
    with server:
        url = f'http://127.0.0.1:{server.server_port}/'
        print(f'ROB RUN tracker at {url}\nKeep this window open. Press Ctrl+C to stop.', flush=True)
        threading.Thread(target=run_updates, args=(stop,), daemon=True).start()
        threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("Tracker stopped.")
        finally:
            stop.set()


if __name__ == '__main__':
    main()
