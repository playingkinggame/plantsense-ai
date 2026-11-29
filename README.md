# plantsense-ai

AI‑powered plant monitoring and analysis platform.

## Description
**plantsense-ai** combines a TypeScript‑based frontend with a Python backend to provide real‑time monitoring, data analysis, and machine‑learning insights for plant health. The project includes a command‑line interface (CLI) for administrative tasks and a web application for visual interaction.

## Features & Tech Stack
- **Frontend**: TypeScript, React (TSX), CSS/HTML  
- **Backend**: Python (FastAPI/Flask‑style entry points)  
- **CLI**: Python script (`cli.py`) for management operations  
- **Machine Learning**: Integrated AI models for plant health analysis (Python)  
- **Cross‑platform**: Runs on any system with Node.js and Python installed  

## Getting Started

### Prerequisites
- **Node.js** (v18+ recommended) for the frontend  
- **Python** (3.9+ recommended) for the backend and CLI  
- **Git** to clone the repository  

### Installation
```bash
# Clone the repository
git clone https://github.com/your-username/plantsense-ai.git
cd plantsense-ai

# Frontend dependencies
cd frontend
npm install

# Backend dependencies
cd ../backend
python -m venv .venv
source .venv/bin/activate   # on Windows: .venv\Scripts\activate
pip install -r requirements.txt   # (if a requirements file exists)
```

### Running the Application
```bash
# Start the backend API
cd backend
python app/main.py   # launches the web server

# In a separate terminal, start the frontend
cd frontend
npm run dev          # launches the React development server
```

### Using the CLI
```bash
cd backend
python app/cli.py --help   # shows available commands
```

## Configuration
Configuration files are not included in the repository snapshot. Adjust environment variables or configuration modules in the `backend/app` directory as needed (e.g., database URLs, model paths, API keys).

## Project Structure
```
plantsense-ai/
├─ backend/
│  ├─ app/
│  │  ├─ cli.py          # command‑line interface
│  │  ├─ main.py         # backend entry point (web server)
│  │  └─ ...             # additional Python modules
│  └─ tests/             # Python test suite (5 test files)
├─ frontend/
│  ├─ src/
│  │  ├─ main.tsx        # frontend entry point
│  │  └─ ...             # React components, styles, etc.
│  └─ ...                # build configuration, assets
└─ README.md (this file)
```

## Testing
The repository includes a Python test suite (`backend/tests`). Run the tests with your preferred test runner, for example:

```bash
cd backend
source .venv/bin/activate   # activate virtual environment
pytest                      # or python -m unittest discover
```

## License
This project is licensed under the **MIT License**.
