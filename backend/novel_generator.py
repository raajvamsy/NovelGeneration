import random
import requests
import json
from datetime import datetime, timedelta

OLLAMA_API = "http://localhost:11434/api/generate"

def query_ollama(prompt, model="llama3.2:1b", stream=True):
    data = {
        "model": model,
        "prompt": prompt,
        "stream": stream
    }
    response = requests.post(OLLAMA_API, json=data, stream=stream)
    
    if stream:
        for line in response.iter_lines():
            if line:
                chunk = json.loads(line)
                if 'response' in chunk:
                    yield chunk['response']
    else:
        if response.status_code == 200:
            return response.json()['response']
        else:
            raise Exception(f"Error querying Ollama: {response.text}")

class WorldState:
    def __init__(self, initial_concept):
        self.initial_concept = initial_concept
        self.environment = {}
        self.characters = []
        self.events = []
        self.time = datetime(2023, 1, 1)  # Start date
        self.locations = {}
        self.weather = {}

    def add_event(self, event_type, **kwargs):
        self.events.append({"time": self.time, "type": event_type, **kwargs})

    def add_location(self, name, description):
        self.locations[name] = description

    def add_character(self, character):
        self.characters.append(character)

    def update_time(self, hours):
        self.time += timedelta(hours=hours)

    def get_summary(self):
        return {
            "time": self.time.strftime("%Y-%m-%d %H:%M"),
            "weather": self.weather,
            "locations": self.locations,
            "characters": [c.get_summary() for c in self.characters],
            "recent_events": self.events[-10:]  # Last 10 events
        }

class Character:
    def __init__(self, name, description, location):
        self.name = name
        self.description = description
        self.location = location
        self.health = 100
        self.relationships = {}

    def act(self, world_state):
        prompt = f"Given this character: {self.description}, in location: {self.location}, with current weather: {world_state.weather}, describe an action the character takes."
        action = ""
        for chunk in query_ollama(prompt):
            action += chunk
            yield f"{self.name}: {chunk}"
        world_state.add_event("character_action", character=self.name, action=action)

    def get_summary(self):
        return {
            "name": self.name,
            "location": self.location,
            "health": self.health
        }

class GodModel:
    def __init__(self, characteristics):
        self.characteristics = characteristics
    
    def create_environment(self, world_state):
        prompt = f"Create a detailed environment for a world where {world_state.initial_concept}. Describe 5 distinct locations within this world."
        environment_description = ""
        yield ""
        for chunk in query_ollama(prompt):
            environment_description += chunk
            yield chunk
        world_state.environment['description'] = environment_description
        
        locations_prompt = f"Based on this environment description, list 5 key locations in the format 'location_name: brief_description':\n{environment_description}"
        locations_response = ""
        for chunk in query_ollama(locations_prompt):
            locations_response += chunk
            yield chunk
        for line in locations_response.split('\n'):
            if ':' in line:
                name, desc = line.split(':', 1)
                world_state.add_location(name.strip(), desc.strip())
    
    def manage_weather(self, world_state):
        prompt = f"Given the current environment and season, describe the weather for the next day in one sentence."
        weather = ""
        for chunk in query_ollama(prompt):
            weather += chunk
            yield chunk
        world_state.weather = weather
        world_state.add_event("weather_change", description=weather)
    
    def create_natural_disaster(self, world_state):
        prompt = f"Given the current environment and weather: {world_state.weather}, describe a natural disaster that occurs."
        disaster = ""
        for chunk in query_ollama(prompt):
            disaster += chunk
            yield chunk
        world_state.add_event("natural_disaster", description=disaster)
        return disaster
    
    def create_character(self, world_state):
        if not world_state.locations:
            yield "Error: No locations available to place character. Please create environment first."
            return

        location = random.choice(list(world_state.locations.keys()))
        prompt = f"Create a character that lives in this location: {location}. Provide a name and a brief description of their appearance and personality."
        character_info = ""
        yield f"God: create a character. James: k "
        for chunk in query_ollama(prompt):
            character_info += chunk
            yield chunk
        name, description = character_info.split('\n', 1)
        character = Character(name.strip(), description.strip(), location)
        world_state.add_character(character)
        world_state.add_event("character_created", name=character.name, location=location)
        yield f"{name.strip()}: started going out "
        return character

class Novel:
    def __init__(self, initial_concept):
        self.world_state = WorldState(initial_concept)
        self.god_model = GodModel(characteristics={"creativity": 0.9, "chaos": 0.5})
        self.chapters = []

    def initialize_world(self):
        yield from self.god_model.create_environment(self.world_state)

    def create_character(self):
        yield from self.god_model.create_character(self.world_state)

    def generate_chapter(self):
        chapter_events = []
        for _ in range(10):  # 10 events per chapter
            self.world_state.update_time(random.randint(1, 6))
            yield from self.god_model.manage_weather(self.world_state)
            if random.random() < 0.1:  # 10% chance of natural disaster
                disaster = yield from self.god_model.create_natural_disaster(self.world_state)
                chapter_events.append(f"Disaster struck: {disaster}")
            
            for character in self.world_state.characters:
                action = yield from character.act(self.world_state)
                chapter_events.append(f"{character.name} {action}")
        
        # Generate chapter narrative
        chapter_prompt = f"Create a coherent narrative for a chapter based on these events: {'. '.join(chapter_events)}"
        chapter_text = ""
        for chunk in query_ollama(chapter_prompt):
            chapter_text += chunk
            yield chunk
        self.chapters.append(chapter_text)
        return chapter_text, chapter_events

    def get_full_novel(self):
        return "\n\n".join(self.chapters)