import random
import requests
import json
from datetime import datetime, timedelta
import chromadb
from chromadb.utils import embedding_functions
import logging
import pickle
from typing import List, Dict
import networkx as nx
from googletrans import Translator, LANGUAGES

# Set up logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

OLLAMA_API = "http://localhost:11434/api/generate"
OUTPUT_FILE = "novel_simulation_output.md"

def query_ollama(prompt, temp=0, model="llama3.2", stream=True):
    data = {
        "model": model,
        "prompt": prompt,
        "stream": stream,
         "options": {"temperature": temp}
    }
    try:
        response = requests.post(OLLAMA_API, json=data, stream=stream)
        response.raise_for_status()
        write_to_file("\n\n")
        if stream:
            chunk = ""
            for line in response.iter_lines():
                if line:
                    part = json.loads(line)
                    if 'response' in part:
                        chunk += part['response']
                        write_to_file(part['response'])
            return chunk
        else:
            return response.json()['response']
    except requests.RequestException as e:
        logging.error(f"Error querying Ollama: {e}")
        return ""

def translate_content(content):
    # Replace newlines with a placeholder
    placeholder = "__"
    content_with_placeholder = content.replace('\n', placeholder)
    # Initialize the translator
    translator = Translator()
    
    # Translate the content
    translated_content = translator.translate(content_with_placeholder, dest='te').text
    
    # Replace the placeholder with actual newlines in the translated content
    translated_content_with_newlines = translated_content.replace(placeholder, '\n')
    
    return translated_content_with_newlines

def write_to_file(content):
    try:
        with open(OUTPUT_FILE, "a") as f:
            f.write((content))
    except IOError as e:
        logging.error(f"Error writing to file: {e}")

class WorldState:
    def __init__(self, initial_concept):
        self.initial_concept = initial_concept
        self.environment = {}
        self.characters = []
        self.events = []
        self.time = datetime(2023, 1, 1)
        self.locations = {}
        self.weather = {}
        self.flora = {}
        self.fauna = {}
        self.resources = {}
        self.chroma_client = chromadb.PersistentClient(path="/tmp/novel_simulation_chromadb")
        self.collection = self.chroma_client.get_or_create_collection(
            name="novel_simulation_content",
            embedding_function=embedding_functions.DefaultEmbeddingFunction()
        )
        self.relationship_graph = nx.Graph()
        self.load_state("final_world_state.pkl")

    def __getstate__(self):
        state = self.__dict__.copy()
        # Exclude non-picklable attributes
        # del state['chroma_client']
        # del state['collection']
        # del state['relationship_graph']
        return state

    def __setstate__(self, state):
        self.__dict__.update(state)
        # Reinitialize any non-picklable attributes
        self.chroma_client = chromadb.PersistentClient(path="/tmp/novel_simulation_chromadb")
        self.collection = self.chroma_client.get_or_create_collection(
            name="novel_simulation_content",
            embedding_function=embedding_functions.DefaultEmbeddingFunction()
        )
        self.relationship_graph = nx.Graph()

    def add_event(self, event_type, **kwargs):
        self.events.append({"time": self.time, "type": event_type, **kwargs})

    def add_location(self, name, description):
        self.locations[name] = description

    def add_character(self, character):
        self.characters.append(character)
        self.relationship_graph.add_node(character.name)

    def update_time(self, hours):
        self.time += timedelta(hours=hours)

    def get_summary(self):
        return {
            "time": self.time.strftime("%Y-%m-%d %H:%M"),
            "weather": self.weather,
            "locations": self.locations,
            "characters": [c.get_summary() for c in self.characters],
            "recent_events": self.events[-10:],
            "flora": self.flora,
            "fauna": self.fauna,
            "resources": self.resources
        }

    def index_content(self, content, metadata=None):
        self.collection.add(
            documents=[content],
            metadatas=[metadata or {}],
            ids=[f"content_{datetime.now().timestamp()}"]
        )

    def retrieve_context(self, query, n_results=5):
        results = self.collection.query(query_texts=[query], n_results=n_results)
        return results['documents'][0]

    def update_state(self, key, value, metadata_type):
        setattr(self, key, value)
        self.index_content(json.dumps({key: value}), metadata={"type": metadata_type})

    def add_relationship(self, char1, char2, relationship_type):
        self.relationship_graph.add_edge(char1.name, char2.name, type=relationship_type)

    def get_relationships(self, character):
        return [(neighbor, self.relationship_graph[character.name][neighbor]['type'])
                for neighbor in self.relationship_graph.neighbors(character.name)]

    def save_state(self, filename):
        with open(filename, 'wb') as f:
            pickle.dump(self, f)

    @staticmethod
    def load_state(filename):
        with open(filename, 'rb') as f:
            if not f.read():
                return None
            else:
                return pickle.load(f)
            

class Character:
    def __init__(self, name, description, location):
        self.name = name
        self.description = description
        self.location = location
        self.health = 100
        self.relationships = {}
        self.memory = []
        self.goals: List[str] = []
        self.personality: Dict[str, float] = {}

    def act(self, world_state):
        context = world_state.retrieve_context(f"Character {self.name} in {self.location}")
        prompt = (
            f"Character: {self.name}\n"
            f"Description: {self.description}\n"
            f"Location: {self.location}\n"
            f"Weather: {world_state.weather}\n"
            f"Goals: {', '.join(self.goals)}\n"
            f"Personality: {self.personality}\n"
            f"Context: {' '.join(context)}\n"
            "Based on this information, what action does the character take? Describe in one sentence."
        )
        action = query_ollama(prompt)
        world_state.add_event("character_action", character=self.name, action=action)
        write_to_file(f"{self.name}: {action}\n")
        return action

    def get_summary(self):
        return {
            "name": self.name,
            "location": self.location,
            "health": self.health,
            "goals": self.goals,
            "personality": self.personality
        }

    def update_memory(self, event):
        self.memory.append(event)

    def set_goal(self, goal):
        self.goals.append(goal)

    def set_personality(self, traits):
        self.personality.update(traits)

class WorldSimulation:
    def __init__(self, initial_concept):
        self.world_state = WorldState(initial_concept)
        # self.god_model = GodModel(characteristics={"creativity": 0.9, "chaos": 0.5})

    def create_environment(self):
        prompt = (
            f"Create a detailed environment for a world where {self.world_state.initial_concept}. "
            "Please format the output as follows:\n"
            "\n"
            "### Locations:\n"
            "- **Location [Name]**: [Brief Description]\n"
            "  - **Flora**:\n"
            "    - **Flora [Name]**: [Description of Flora]\n"
            "    - **Flora [Name]**: [Description of Flora]\n"
            "  - **Fauna**:\n"
            "    - **Fauna [Name]**: [Description of Fauna]\n"
            "    - **Fauna [Name]**: [Description of Fauna]\n"
            "  - **Resources**:\n"
            "    - **Resource [Name]**: [Description of Resource]\n"
            "    - **Resource [Name]**: [Description of Resource]\n"
            "\n"
            "Repeat this structure for each location. Ensure that each category is clearly marked, "
            "with consistent formatting throughout the output. Here’s an example of what the output should look like:\n"
            "\n"
            "- **Location Mystic Forest**: A dense forest filled with ancient trees and mystical creatures.\n"
            "  - **Flora**:\n"
            "    - **Glowbark Tree**: A tree that glows in the dark, illuminating the forest at night.\n"
            "    - **Healing Herb**: A rare herb known for its medicinal properties.\n"
            "  - **Fauna**:\n"
            "    - **Moonlight Deer**: A deer that appears under the moonlight, known for its grace.\n"
            "    - **Whispering Owl**: An owl that can mimic sounds, often seen at night.\n"
            "  - **Resources**:\n"
            "    - **Crystal Water**: Pure water from the forest streams that has healing properties.\n"
            "    - **Mystic Stones**: Stones that are said to enhance magical abilities.\n"
            "\n"
            "Provide detailed descriptions for each element in the format outlined above."
        )

        environment_description = query_ollama(prompt)
        self.world_state.index_content(environment_description, metadata={"type": "environment"})
        self.world_state.environment['description'] = environment_description
        
        self._parse_environment(environment_description)

    def _parse_environment(self, description):
        lines = description.split('\n')
        current_category = None
        current_location = None

        for line in lines:
            line = line.strip()
            
            # Check if the line contains "Location" and handle markdown headers
            if 'Location' in line:
                try:
                    # Remove markdown headers (e.g., ####) if present
                    location_info = line.replace('#### ', '').split('Location', 1)[1]
                    name, desc = location_info.split(':', 1)
                    current_location = name.strip()
                    self.world_state.locations[current_location] = {
                        'description': desc.strip(),
                        'flora': {},
                        'fauna': {},
                        'resources': {}
                    }
                except ValueError:
                    print(f"Error parsing location: {line}")
                    continue  # Skip this line if it doesn't match the expected format

            elif 'flora' in line.lower():
                current_category = 'flora'
            elif 'fauna' in line.lower():
                current_category = 'fauna'
            elif 'resources' in line.lower():
                current_category = 'resources'
            elif line.startswith('-') and current_location:
                # Extract the name and description for flora/fauna/resources
                name_desc = line[1:].strip()  # Remove the leading '-'
                try:
                    name, desc = name_desc.split(':', 1)
                    if current_category:
                        self.world_state.locations[current_location][current_category][name.strip()] = desc.strip()
                except ValueError:
                    print(f"Error parsing {current_category} entry: {name_desc}")
                    continue  # Skip this line if it doesn't match the expected format

    def manage_weather(self):
        context = self.world_state.retrieve_context("Current environment and weather")
        prompt = (
            f"Given the current environment and recent weather conditions:\n"
            f"{' '.join(context)}\n"
            f"Based on this information, describe the expected weather for the next day in one clear and concise sentence. "
            f"Please consider the current season, recent weather patterns, and any significant environmental factors."
        )
        weather = query_ollama(prompt)
        self.world_state.update_state('weather', weather, 'weather')
        self.world_state.add_event("weather_change", description=weather)
    
    def create_natural_disaster(self):
        context = self.world_state.retrieve_context("Current environment, weather, and recent events")
        prompt = (
            "Given the current state of the world:\n"
            f"{' '.join(context)}\n\n"
            "Describe a natural disaster that occurs, considering the environment, "
            "recent weather patterns, and any relevant events. Please include details "
            "about the disaster's type, impact on the environment and inhabitants, and "
            "any immediate consequences."
        )
        disaster = query_ollama(prompt)
        self.world_state.add_event("natural_disaster", description=disaster)
        self.world_state.index_content(disaster, metadata={"type": "natural_disaster"})
        return disaster
    
    def create_character(self):
        if not self.world_state.locations:
            logging.error("No locations available to place character. Please create environment first.")
            return None

        location = random.choice(list(self.world_state.locations.keys()))
        context = self.world_state.retrieve_context(f"Character creation in {location}")
        
        prompt = (
            f"Given the following context about the world and the location {location}:\n"
            f"{' '.join(context)}\n"
            f"Create a character that lives in this location. "
            f"Provide the output in the following format:\n"
            f"Name: <name>\n"
            f"Description: <description>\n"
            f"Goals: <goal1>, <goal2>, <goal3>\n"
            f"Ensure each section is clearly labeled."
        )
        
        character_info = query_ollama(prompt)
        
        # Parse character info
        lines = character_info.split('\n')
        try:
            name = lines[0].split(':')[1].strip()
            description = lines[1].split(':')[1].strip()
            goals = [goal.strip() for goal in lines[2].split(':')[1].split(',')]
        except IndexError:
            logging.error("Failed to parse character info. Response was: %s", character_info)
            return None
        
        character = Character(name, description, location)
        for goal in goals:
            character.set_goal(goal)

        # Generate personality traits
        personality_prompt = (
            f"For the character {name}, provide five personality traits as key-value pairs, "
            f"where the key is the trait and the value is a float between 0 and 1 indicating the strength of that trait. "
            f"Format as 'Trait: value'."
        )
        
        personality_response = query_ollama(personality_prompt)
        personality_traits = {}
        
        for line in personality_response.split('\n'):
            if ':' in line:
                try:
                    trait, value = line.split(':')
                    personality_traits[trait.strip()] = float(value.strip())
                except ValueError:
                    logging.error("Invalid format for personality trait: %s", line)
        
        character.set_personality(personality_traits)
        
        self.world_state.add_character(character)
        self.world_state.add_event("character_created", name=character.name, location=location)
        self.world_state.index_content(character_info, metadata={"type": "character"})
        
        return character

    def create_world_event(self):
        context = self.world_state.retrieve_context("Recent events and current world state")
        prompt = (
            f"Given the current state of the world and recent events:\n"
            f"{' '.join(context)}\n"
            f"Describe a major event that occurs and affects multiple characters or locations."
        )
        event = query_ollama(prompt)
        self.world_state.add_event("world_event", description=event)
        self.world_state.index_content(event, metadata={"type": "world_event"})
        return event

    def evolve_world(self):
        context = self.world_state.retrieve_context("Current world state and recent events")
        prompt = (
            f"Based on the current world state and recent events:\n"
            f"{' '.join(context)}\n"
            f"Describe how the world evolves over the next month. Include changes in flora, fauna, or resources."
        )
        evolution = query_ollama(prompt)
        self.world_state.add_event("world_evolution", description=evolution)
        self.world_state.index_content(evolution, metadata={"type": "world_evolution"})
        self._parse_environment(evolution)
        return evolution

    def create_or_destroy(self, action_type):
        context = self.world_state.retrieve_context("Current world state and recent events")
        if action_type == "create":
            prompt = (
                f"Based on the current world state and recent events:\n"
                f"{' '.join(context)}\n"
                f"Describe a new element (e.g., a new species, landform, or phenomenon) that comes into existence in this world."
            )
        else:  # destroy
            prompt = (
                f"Based on the current world state and recent events:\n"
                f"{' '.join(context)}\n"
                f"Describe an existing element of this world that is destroyed or fundamentally changed."
            )
        
        result = query_ollama(prompt)
        self.world_state.add_event(f"god_{action_type}", description=result)
        self.world_state.index_content(result, metadata={"type": f"god_{action_type}"})
        return result

    def generate_dialogue(self, characters):
        character_descriptions = "\n".join([f"{c.name}: {c.description}" for c in characters])
        context = self.world_state.retrieve_context("Recent events and current world state")
        prompt = (
            f"Generate a dialogue between these characters:\n{character_descriptions}\n"
            f"Context: {' '.join(context)}\n"
            f"Current world state: {json.dumps(self.world_state.get_summary(), indent=2)}\n"
            f"Write the dialogue in a natural, flowing manner."
        )
        dialogue = query_ollama(prompt)
        return dialogue

    def simulate(self, num_days):
        self.create_environment()
        self.manage_weather()

        for day in range(num_days):
            logging.info(f"Simulating day {day + 1}")
            
            # Create new characters (20% chance each day)
            if random.random() < 0.4:
                self.create_character()

            # Character actions
            for character in self.world_state.characters:
                character.act(self.world_state)

            # Generate dialogue (80% chance each day)
            if random.random() < 0.8 and len(self.world_state.characters) >= 2:
                dialogue_characters = random.sample(self.world_state.characters, 2)
                dialogue = self.generate_dialogue(dialogue_characters)
                self.world_state.add_event("dialogue", characters=[c.name for c in dialogue_characters], content=dialogue)

            # World events (30% chance each day)
            if random.random() < 0.3:
                self.create_world_event()

            # Natural disasters (0.01% chance each day)
            if random.random() < 0.0001:
                self.create_natural_disaster()

            # God's creation or destruction (0.5% chance each day)
            if random.random() < 0.005:
                action_type = random.choice(["create", "destroy"])
                self.create_or_destroy(action_type)

            # Evolve world (every 7 days)
            if (day + 1) % 7 == 0:
                self.evolve_world()

            # Update time and weather
            self.world_state.update_time(24)  # Move forward one day
            if (day + 1) % 15 == 0:
                self.manage_weather()

        # Save the final state
        self.world_state.save_state("final_world_state.pkl")

    def interactive_mode(self):
        print("Welcome to the interactive mode of the World Simulation!")
        while True:
            command = input("Enter a command (simulate/interact/status/quit): ").lower()
            if command == "simulate":
                days = int(input("Enter number of days to simulate: "))
                self.simulate(days)
            elif command == "interact":
                self.character_interaction()
            elif command == "status":
                self.print_world_status()
            elif command == "quit":
                break
            else:
                print("Invalid command.")

    def character_interaction(self):
        if not self.world_state.characters:
            print("There are no characters in the world yet.")
            return

        print("Available characters:")
        for i, character in enumerate(self.world_state.characters):
            print(f"{i+1}. {character.name}")

        choice = int(input("Choose a character to interact with (number): ")) - 1
        if 0 <= choice < len(self.world_state.characters):
            character = self.world_state.characters[choice]
            action = input(f"What would you like {character.name} to do? ")
            context = self.world_state.retrieve_context(f"Character {character.name} in {character.location}")
            prompt = (
                f"Character: {character.name}\n"
                f"Description: {character.description}\n"
                f"Location: {character.location}\n"
                f"Weather: {self.world_state.weather}\n"
                f"Goals: {', '.join(character.goals)}\n"
                f"Personality: {character.personality}\n"
                f"Context: {' '.join(context)}\n"
                f"User-directed action: {action}\n"
                "Based on this information, describe how the character performs this action and its consequences."
            )
            result = query_ollama(prompt)
            print(result)
            self.world_state.add_event("user_interaction", character=character.name, action=action, result=result)
        else:
            print("Invalid character choice.")

    def print_world_status(self):
        summary = self.world_state.get_summary()
        print(json.dumps(summary, indent=2))

def main():
    initial_concept = """a fictional story that explores what might have happened if two real-life Indian revolutionaries, Alluri Sitarama Raju and Komaram Bheem, had met and been inspired by each other: 
The story is set in the 1920s, before the two revolutionaries began their fight for India's independence from the British Raj. 
The story follows Komaram Bheem (N.T. Rama Rao Jr.) as he seeks revenge against the British for the abduction and murder of a young girl. However, he faces challenges from a brutal regime and from his fellow countryman Alluri Sitarama Raju (Ram Charan Teja), who is working for the British."""
    simulation = WorldSimulation(initial_concept)
    simulation.interactive_mode()

if __name__ == "__main__":
    main()