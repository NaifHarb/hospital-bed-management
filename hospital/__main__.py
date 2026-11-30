import argparse
import getpass
import os
import webbrowser
from threading import Timer
from pathlib import Path

from waitress import serve
from . import create_app


def main():
    parser = argparse.ArgumentParser(description='Hospital Bed Management v2')
    parser.add_argument('--demo', action='store_true', help='Use a separate fictional demo database and sample accounts')
    parser.add_argument('--open', action='store_true', help='Open the local URL in a browser')
    parser.add_argument('--port', type=int, default=8766)
    parser.add_argument('--database', type=Path)
    args = parser.parse_args()
    instance = Path(__file__).resolve().parent.parent / 'instance'
    instance.mkdir(exist_ok=True)
    database = args.database or instance / ('demo.sqlite3' if args.demo else 'hospital.sqlite3')
    password = '123456' if args.demo else os.getenv('HOSPITAL_ADMIN_PASSWORD')
    if not args.demo and (not database.exists() or not database.stat().st_size):
        while not password or not 12 <= len(password) <= 128:
            password = getpass.getpass('Set the admin password (12–128 characters): ')
    app = create_app(dict(DEMO=args.demo, ADMIN_PASSWORD=password, DATABASE=database))
    url = f'http://127.0.0.1:{args.port}'
    print(url, flush=True)
    if args.open:
        timer = Timer(1, webbrowser.open, (url,))
        timer.daemon = True
        timer.start()
    serve(app, host='127.0.0.1', port=args.port, threads=6)


if __name__ == '__main__':
    main()
