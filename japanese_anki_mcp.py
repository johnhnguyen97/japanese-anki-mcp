"""
Japanese AnkiConnect MCP Server

A specialized MCP server for Japanese language learning with Anki.
Provides tools for creating vocabulary cards with readings, pitch accent,
example sentences, and audio from JapanesePod101.
"""

import json
import httpx
from typing import Optional, List, Dict, Any
from enum import Enum
from pydantic import BaseModel, Field, ConfigDict, field_validator
from mcp.server.fastmcp import FastMCP

# Initialize the MCP server
mcp = FastMCP("japanese_anki_mcp")

# Configuration
ANKI_CONNECT_URL = "http://localhost:8765"
ANKI_CONNECT_VERSION = 6
DEFAULT_TIMEOUT = 10.0


# ============================================================================
# Shared Utilities
# ============================================================================

async def anki_request(action: str, params: Optional[Dict[str, Any]] = None) -> Any:
    """Make a request to AnkiConnect API."""
    payload = {
        "action": action,
        "version": ANKI_CONNECT_VERSION
    }
    if params:
        payload["params"] = params
    
    async with httpx.AsyncClient(timeout=DEFAULT_TIMEOUT) as client:
        try:
            response = await client.post(ANKI_CONNECT_URL, json=payload)
            response.raise_for_status()
            result = response.json()
            
            if result.get("error"):
                raise Exception(f"AnkiConnect error: {result['error']}")
            
            return result.get("result")
        except httpx.ConnectError:
            raise Exception(
                "Cannot connect to AnkiConnect. Make sure Anki is running "
                "with the AnkiConnect plugin installed (addon code: 2055492159)."
            )
        except httpx.TimeoutException:
            raise Exception("AnkiConnect request timed out.")


def generate_audio_url(word: str, reading: str) -> str:
    """Generate JapanesePod101 audio URL for a word."""
    return f"https://assets.languagepod101.com/dictionary/japanese/audiomp3.php?kanji={word}&kana={reading}"


def generate_audio_filename(word: str, reading: str) -> str:
    """Generate filename for audio file."""
    return f"jpod_{reading}_{word}.mp3"


def format_furigana(word: str, reading: str) -> str:
    """Format word with furigana in Anki format."""
    if word == reading:
        return word
    return f"{word}[{reading}]"


class ResponseFormat(str, Enum):
    """Output format for tool responses."""
    MARKDOWN = "markdown"
    JSON = "json"


def format_response(data: Any, format_type: ResponseFormat, markdown_formatter=None) -> str:
    """Format response based on requested format."""
    if format_type == ResponseFormat.JSON:
        return json.dumps(data, ensure_ascii=False, indent=2)
    elif markdown_formatter:
        return markdown_formatter(data)
    return str(data)


# ============================================================================
# Input Models
# ============================================================================

class CheckConnectionInput(BaseModel):
    """Input for checking AnkiConnect connection."""
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')


class ListDecksInput(BaseModel):
    """Input for listing decks."""
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    
    response_format: ResponseFormat = Field(
        default=ResponseFormat.MARKDOWN,
        description="Output format: 'markdown' for human-readable or 'json' for machine-readable"
    )


class ListModelsInput(BaseModel):
    """Input for listing note models."""
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    
    response_format: ResponseFormat = Field(
        default=ResponseFormat.MARKDOWN,
        description="Output format: 'markdown' for human-readable or 'json' for machine-readable"
    )


class GetModelFieldsInput(BaseModel):
    """Input for getting model fields."""
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    
    model_name: str = Field(
        ...,
        description="Name of the note model (e.g., 'Basic', 'Japanese Vocab')",
        min_length=1,
        max_length=200
    )
    response_format: ResponseFormat = Field(
        default=ResponseFormat.MARKDOWN,
        description="Output format: 'markdown' for human-readable or 'json' for machine-readable"
    )


class AddJapaneseVocabInput(BaseModel):
    """Input for adding a Japanese vocabulary card."""
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    
    deck_name: str = Field(
        ...,
        description="Name of the deck to add the card to (e.g., 'Japanese::Vocabulary')",
        min_length=1,
        max_length=200
    )
    model_name: str = Field(
        ...,
        description="Name of the note model to use (e.g., 'Basic', 'Japanese Vocab')",
        min_length=1,
        max_length=200
    )
    word: str = Field(
        ...,
        description="The Japanese word in kanji or kana (e.g., '食べる', 'たべる')",
        min_length=1,
        max_length=100
    )
    reading: str = Field(
        ...,
        description="The reading in hiragana (e.g., 'たべる')",
        min_length=1,
        max_length=100
    )
    meaning: str = Field(
        ...,
        description="English meaning/translation (e.g., 'to eat')",
        min_length=1,
        max_length=500
    )
    front_field: str = Field(
        default="Front",
        description="Name of the front field in your note model",
        min_length=1,
        max_length=100
    )
    back_field: str = Field(
        default="Back",
        description="Name of the back field in your note model",
        min_length=1,
        max_length=100
    )
    example_sentence: Optional[str] = Field(
        default=None,
        description="Optional example sentence in Japanese",
        max_length=1000
    )
    example_translation: Optional[str] = Field(
        default=None,
        description="Optional English translation of the example sentence",
        max_length=1000
    )
    pitch_accent: Optional[str] = Field(
        default=None,
        description="Optional pitch accent pattern (e.g., '0', '1', '2' or 'アタマダカ')",
        max_length=50
    )
    part_of_speech: Optional[str] = Field(
        default=None,
        description="Part of speech (e.g., '動詞', 'verb', '名詞', 'noun')",
        max_length=100
    )
    jlpt_level: Optional[str] = Field(
        default=None,
        description="JLPT level (e.g., 'N5', 'N4', 'N3', 'N2', 'N1')",
        pattern=r'^N[1-5]$'
    )
    tags: Optional[List[str]] = Field(
        default_factory=list,
        description="List of tags to add to the card",
        max_length=20
    )
    add_audio: bool = Field(
        default=True,
        description="Whether to add JapanesePod101 audio pronunciation"
    )
    audio_field: Optional[str] = Field(
        default=None,
        description="Field name to add audio to (defaults to front_field)"
    )
    allow_duplicate: bool = Field(
        default=False,
        description="Whether to allow duplicate cards"
    )
    
    @field_validator('reading')
    @classmethod
    def validate_reading(cls, v: str) -> str:
        """Ensure reading contains only hiragana/katakana."""
        # Basic check - in production you might want more thorough validation
        return v.strip()


class AddBulkVocabInput(BaseModel):
    """Input for adding multiple Japanese vocabulary cards."""
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    
    deck_name: str = Field(
        ...,
        description="Name of the deck to add cards to",
        min_length=1,
        max_length=200
    )
    model_name: str = Field(
        ...,
        description="Name of the note model to use",
        min_length=1,
        max_length=200
    )
    front_field: str = Field(
        default="Front",
        description="Name of the front field in your note model"
    )
    back_field: str = Field(
        default="Back",
        description="Name of the back field in your note model"
    )
    words: List[Dict[str, Any]] = Field(
        ...,
        description=(
            "List of word objects with keys: word, reading, meaning. "
            "Optional: example_sentence, example_translation, pitch_accent, "
            "part_of_speech, jlpt_level, tags"
        ),
        min_length=1,
        max_length=100
    )
    add_audio: bool = Field(
        default=True,
        description="Whether to add JapanesePod101 audio pronunciation"
    )
    audio_field: Optional[str] = Field(
        default=None,
        description="Field name to add audio to (defaults to front_field)"
    )
    allow_duplicate: bool = Field(
        default=False,
        description="Whether to allow duplicate cards"
    )


class SearchNotesInput(BaseModel):
    """Input for searching notes."""
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    
    query: str = Field(
        ...,
        description=(
            "Anki search query. Examples: 'deck:Japanese', 'tag:N5', "
            "'front:食べる', 'added:7' (added in last 7 days)"
        ),
        min_length=1,
        max_length=500
    )
    limit: int = Field(
        default=20,
        description="Maximum number of results to return",
        ge=1,
        le=100
    )
    response_format: ResponseFormat = Field(
        default=ResponseFormat.MARKDOWN,
        description="Output format: 'markdown' for human-readable or 'json' for machine-readable"
    )


class GetNoteInfoInput(BaseModel):
    """Input for getting note information."""
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    
    note_ids: List[int] = Field(
        ...,
        description="List of note IDs to get information for",
        min_length=1,
        max_length=50
    )
    response_format: ResponseFormat = Field(
        default=ResponseFormat.MARKDOWN,
        description="Output format: 'markdown' for human-readable or 'json' for machine-readable"
    )


class UpdateNoteInput(BaseModel):
    """Input for updating a note."""
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    
    note_id: int = Field(
        ...,
        description="ID of the note to update",
        gt=0
    )
    fields: Dict[str, str] = Field(
        ...,
        description="Dictionary of field names to new values"
    )


class DeleteNotesInput(BaseModel):
    """Input for deleting notes."""
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    
    note_ids: List[int] = Field(
        ...,
        description="List of note IDs to delete",
        min_length=1,
        max_length=100
    )


class ManageTagsInput(BaseModel):
    """Input for adding or removing tags."""
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    
    note_ids: List[int] = Field(
        ...,
        description="List of note IDs to modify",
        min_length=1,
        max_length=100
    )
    tags: str = Field(
        ...,
        description="Space-separated list of tags",
        min_length=1,
        max_length=500
    )
    action: str = Field(
        ...,
        description="'add' to add tags or 'remove' to remove tags",
        pattern=r'^(add|remove)$'
    )


class CreateDeckInput(BaseModel):
    """Input for creating a deck."""
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    
    deck_name: str = Field(
        ...,
        description="Name of the deck to create (use :: for subdecks, e.g., 'Japanese::JLPT::N5')",
        min_length=1,
        max_length=200
    )


class GetDeckStatsInput(BaseModel):
    """Input for getting deck statistics."""
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    
    deck_name: str = Field(
        ...,
        description="Name of the deck to get stats for",
        min_length=1,
        max_length=200
    )
    response_format: ResponseFormat = Field(
        default=ResponseFormat.MARKDOWN,
        description="Output format: 'markdown' for human-readable or 'json' for machine-readable"
    )


class SyncInput(BaseModel):
    """Input for syncing with AnkiWeb."""
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')


class CreateJapaneseModelInput(BaseModel):
    """Input for creating a Japanese vocabulary note model."""
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    
    model_name: str = Field(
        default="Japanese Vocab",
        description="Name for the new model",
        min_length=1,
        max_length=200
    )
    include_pitch_accent: bool = Field(
        default=True,
        description="Include a pitch accent field"
    )
    include_example: bool = Field(
        default=True,
        description="Include example sentence fields"
    )
    include_part_of_speech: bool = Field(
        default=True,
        description="Include part of speech field"
    )
    include_jlpt: bool = Field(
        default=True,
        description="Include JLPT level field"
    )


# ============================================================================
# Tools
# ============================================================================

@mcp.tool(
    name="anki_check_connection",
    annotations={
        "title": "Check AnkiConnect Connection",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False
    }
)
async def check_connection(params: CheckConnectionInput) -> str:
    """Check if AnkiConnect is running and accessible.
    
    Verifies the connection to Anki and returns the AnkiConnect version.
    Make sure Anki is open with the AnkiConnect plugin installed.
    
    Returns:
        str: Connection status and AnkiConnect version
    """
    try:
        version = await anki_request("version")
        return f"✅ Connected to AnkiConnect version {version}"
    except Exception as e:
        return f"❌ Connection failed: {str(e)}"


@mcp.tool(
    name="anki_list_decks",
    annotations={
        "title": "List All Decks",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False
    }
)
async def list_decks(params: ListDecksInput) -> str:
    """List all available Anki decks.
    
    Returns a list of all deck names in your Anki collection.
    
    Returns:
        str: List of deck names
    """
    try:
        decks = await anki_request("deckNames")
        
        def format_markdown(data):
            lines = ["## Anki Decks", ""]
            for deck in sorted(data):
                indent = "  " * deck.count("::")
                name = deck.split("::")[-1]
                lines.append(f"{indent}- {name}")
            lines.append("")
            lines.append(f"**Total:** {len(data)} deck(s)")
            return "\n".join(lines)
        
        return format_response(decks, params.response_format, format_markdown)
    except Exception as e:
        return f"Error listing decks: {str(e)}"


@mcp.tool(
    name="anki_list_models",
    annotations={
        "title": "List Note Models",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False
    }
)
async def list_models(params: ListModelsInput) -> str:
    """List all available note models (note types).
    
    Returns a list of all note model names in your Anki collection.
    
    Returns:
        str: List of model names
    """
    try:
        models = await anki_request("modelNames")
        
        def format_markdown(data):
            lines = ["## Note Models", ""]
            for model in sorted(data):
                lines.append(f"- {model}")
            lines.append("")
            lines.append(f"**Total:** {len(data)} model(s)")
            return "\n".join(lines)
        
        return format_response(models, params.response_format, format_markdown)
    except Exception as e:
        return f"Error listing models: {str(e)}"


@mcp.tool(
    name="anki_get_model_fields",
    annotations={
        "title": "Get Model Fields",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False
    }
)
async def get_model_fields(params: GetModelFieldsInput) -> str:
    """Get the field names for a specific note model.
    
    Returns the list of fields that a note model contains.
    Use this to know which fields to populate when adding cards.
    
    Returns:
        str: List of field names for the model
    """
    try:
        fields = await anki_request("modelFieldNames", {"modelName": params.model_name})
        
        def format_markdown(data):
            lines = [f"## Fields for '{params.model_name}'", ""]
            for i, field in enumerate(data, 1):
                lines.append(f"{i}. {field}")
            return "\n".join(lines)
        
        return format_response(fields, params.response_format, format_markdown)
    except Exception as e:
        return f"Error getting model fields: {str(e)}"


@mcp.tool(
    name="anki_add_japanese_vocab",
    annotations={
        "title": "Add Japanese Vocabulary Card",
        "readOnlyHint": False,
        "destructiveHint": False,
        "idempotentHint": False,
        "openWorldHint": False
    }
)
async def add_japanese_vocab(params: AddJapaneseVocabInput) -> str:
    """Add a Japanese vocabulary card with optional audio and furigana.
    
    Creates a new vocabulary card with the Japanese word, reading, meaning,
    and optionally downloads audio pronunciation from JapanesePod101.
    
    The front of the card will show: Word [Reading]
    The back will show: Meaning + any additional info
    
    Returns:
        str: Result of the card creation with note ID
    """
    try:
        # Build front content with furigana
        front_content = format_furigana(params.word, params.reading)
        
        # Build back content
        back_parts = [params.meaning]
        if params.part_of_speech:
            back_parts.insert(0, f"<i>{params.part_of_speech}</i>")
        if params.pitch_accent:
            back_parts.append(f"<br><small>Pitch: {params.pitch_accent}</small>")
        if params.jlpt_level:
            back_parts.append(f"<br><small>JLPT: {params.jlpt_level}</small>")
        if params.example_sentence:
            back_parts.append(f"<br><br><b>例文:</b> {params.example_sentence}")
            if params.example_translation:
                back_parts.append(f"<br>{params.example_translation}")
        
        back_content = "".join(back_parts)
        
        # Build fields
        fields = {
            params.front_field: front_content,
            params.back_field: back_content
        }
        
        # Build tags
        tags = list(params.tags) if params.tags else []
        tags.append("japanese")
        if params.jlpt_level:
            tags.append(params.jlpt_level)
        
        # Build note
        note = {
            "deckName": params.deck_name,
            "modelName": params.model_name,
            "fields": fields,
            "tags": tags,
            "options": {
                "allowDuplicate": params.allow_duplicate,
                "duplicateScope": "deck"
            }
        }
        
        # Add audio if requested
        if params.add_audio:
            audio_field = params.audio_field or params.front_field
            note["audio"] = [{
                "url": generate_audio_url(params.word, params.reading),
                "filename": generate_audio_filename(params.word, params.reading),
                "fields": [audio_field]
            }]
        
        # Add the note
        note_id = await anki_request("addNote", {"note": note})
        
        if note_id:
            return (
                f"✅ Card added successfully!\n\n"
                f"**Note ID:** {note_id}\n"
                f"**Word:** {params.word} ({params.reading})\n"
                f"**Meaning:** {params.meaning}\n"
                f"**Deck:** {params.deck_name}\n"
                f"**Tags:** {', '.join(tags)}"
            )
        else:
            return "❌ Failed to add card. It might be a duplicate."
            
    except Exception as e:
        return f"Error adding card: {str(e)}"


@mcp.tool(
    name="anki_add_bulk_vocab",
    annotations={
        "title": "Add Multiple Japanese Vocabulary Cards",
        "readOnlyHint": False,
        "destructiveHint": False,
        "idempotentHint": False,
        "openWorldHint": False
    }
)
async def add_bulk_vocab(params: AddBulkVocabInput) -> str:
    """Add multiple Japanese vocabulary cards at once.
    
    Creates multiple vocabulary cards efficiently in a single operation.
    Each word object should have: word, reading, meaning
    Optional: example_sentence, example_translation, pitch_accent, 
    part_of_speech, jlpt_level, tags
    
    Returns:
        str: Summary of added cards with note IDs
    """
    try:
        notes = []
        
        for word_data in params.words:
            word = word_data.get("word", "")
            reading = word_data.get("reading", "")
            meaning = word_data.get("meaning", "")
            
            if not all([word, reading, meaning]):
                continue
            
            # Build front content
            front_content = format_furigana(word, reading)
            
            # Build back content
            back_parts = [meaning]
            if word_data.get("part_of_speech"):
                back_parts.insert(0, f"<i>{word_data['part_of_speech']}</i>")
            if word_data.get("pitch_accent"):
                back_parts.append(f"<br><small>Pitch: {word_data['pitch_accent']}</small>")
            if word_data.get("jlpt_level"):
                back_parts.append(f"<br><small>JLPT: {word_data['jlpt_level']}</small>")
            if word_data.get("example_sentence"):
                back_parts.append(f"<br><br><b>例文:</b> {word_data['example_sentence']}")
                if word_data.get("example_translation"):
                    back_parts.append(f"<br>{word_data['example_translation']}")
            
            back_content = "".join(back_parts)
            
            # Build tags
            tags = list(word_data.get("tags", [])) if word_data.get("tags") else []
            tags.append("japanese")
            if word_data.get("jlpt_level"):
                tags.append(word_data["jlpt_level"])
            
            # Build note
            note = {
                "deckName": params.deck_name,
                "modelName": params.model_name,
                "fields": {
                    params.front_field: front_content,
                    params.back_field: back_content
                },
                "tags": tags,
                "options": {
                    "allowDuplicate": params.allow_duplicate,
                    "duplicateScope": "deck"
                }
            }
            
            # Add audio if requested
            if params.add_audio:
                audio_field = params.audio_field or params.front_field
                note["audio"] = [{
                    "url": generate_audio_url(word, reading),
                    "filename": generate_audio_filename(word, reading),
                    "fields": [audio_field]
                }]
            
            notes.append(note)
        
        if not notes:
            return "❌ No valid words provided."
        
        # Add all notes
        result = await anki_request("addNotes", {"notes": notes})
        
        # Count successes and failures
        successes = [nid for nid in result if nid is not None]
        failures = len(result) - len(successes)
        
        summary_lines = [
            f"## Bulk Add Results",
            "",
            f"**Successfully added:** {len(successes)} card(s)",
            f"**Failed (duplicates or errors):** {failures}",
            "",
            "### Added Cards:"
        ]
        
        for i, (word_data, note_id) in enumerate(zip(params.words, result)):
            if note_id:
                summary_lines.append(
                    f"- ✅ {word_data.get('word', 'Unknown')} "
                    f"({word_data.get('reading', '')}) - ID: {note_id}"
                )
            else:
                summary_lines.append(
                    f"- ❌ {word_data.get('word', 'Unknown')} "
                    f"({word_data.get('reading', '')}) - Failed"
                )
        
        return "\n".join(summary_lines)
        
    except Exception as e:
        return f"Error adding cards: {str(e)}"


@mcp.tool(
    name="anki_search_notes",
    annotations={
        "title": "Search Notes",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False
    }
)
async def search_notes(params: SearchNotesInput) -> str:
    """Search for notes using Anki's search syntax.
    
    Common search patterns:
    - 'deck:DeckName' - Search in specific deck
    - 'tag:tagname' - Search by tag
    - 'front:text' - Search front field
    - 'added:7' - Added in last 7 days
    - 'is:due' - Cards that are due
    - 'is:new' - New cards
    - 'prop:ivl>30' - Cards with interval > 30 days
    
    Returns:
        str: List of matching notes with their details
    """
    try:
        # Find note IDs
        note_ids = await anki_request("findNotes", {"query": params.query})
        
        if not note_ids:
            return f"No notes found matching: {params.query}"
        
        # Limit results
        note_ids = note_ids[:params.limit]
        
        # Get note info
        notes_info = await anki_request("notesInfo", {"notes": note_ids})
        
        def format_markdown(data):
            lines = [f"## Search Results for: {params.query}", ""]
            lines.append(f"Found {len(note_ids)} note(s)\n")
            
            for note in data:
                lines.append(f"### Note ID: {note['noteId']}")
                lines.append(f"**Model:** {note['modelName']}")
                lines.append(f"**Tags:** {', '.join(note['tags']) if note['tags'] else 'None'}")
                lines.append("**Fields:**")
                for field_name, field_data in note['fields'].items():
                    value = field_data['value'][:100] + "..." if len(field_data['value']) > 100 else field_data['value']
                    # Strip HTML for display
                    import re
                    value = re.sub('<[^<]+?>', '', value)
                    lines.append(f"  - {field_name}: {value}")
                lines.append("")
            
            return "\n".join(lines)
        
        return format_response(notes_info, params.response_format, format_markdown)
        
    except Exception as e:
        return f"Error searching notes: {str(e)}"


@mcp.tool(
    name="anki_get_note_info",
    annotations={
        "title": "Get Note Information",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False
    }
)
async def get_note_info(params: GetNoteInfoInput) -> str:
    """Get detailed information about specific notes.
    
    Returns fields, tags, model name, and card IDs for the specified notes.
    
    Returns:
        str: Detailed note information
    """
    try:
        notes_info = await anki_request("notesInfo", {"notes": params.note_ids})
        
        def format_markdown(data):
            lines = ["## Note Information", ""]
            
            for note in data:
                lines.append(f"### Note ID: {note['noteId']}")
                lines.append(f"**Model:** {note['modelName']}")
                lines.append(f"**Tags:** {', '.join(note['tags']) if note['tags'] else 'None'}")
                lines.append(f"**Cards:** {', '.join(map(str, note.get('cards', [])))}")
                lines.append("**Fields:**")
                for field_name, field_data in note['fields'].items():
                    lines.append(f"  - **{field_name}:** {field_data['value']}")
                lines.append("")
            
            return "\n".join(lines)
        
        return format_response(notes_info, params.response_format, format_markdown)
        
    except Exception as e:
        return f"Error getting note info: {str(e)}"


@mcp.tool(
    name="anki_update_note",
    annotations={
        "title": "Update Note Fields",
        "readOnlyHint": False,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False
    }
)
async def update_note(params: UpdateNoteInput) -> str:
    """Update the fields of an existing note.
    
    Modifies the field values of a note without changing its ID or cards.
    
    Returns:
        str: Result of the update operation
    """
    try:
        await anki_request("updateNoteFields", {
            "note": {
                "id": params.note_id,
                "fields": params.fields
            }
        })
        
        return f"✅ Note {params.note_id} updated successfully!"
        
    except Exception as e:
        return f"Error updating note: {str(e)}"


@mcp.tool(
    name="anki_delete_notes",
    annotations={
        "title": "Delete Notes",
        "readOnlyHint": False,
        "destructiveHint": True,
        "idempotentHint": True,
        "openWorldHint": False
    }
)
async def delete_notes(params: DeleteNotesInput) -> str:
    """Delete notes and their associated cards.
    
    ⚠️ Warning: This permanently deletes the notes and cannot be undone!
    
    Returns:
        str: Result of the deletion
    """
    try:
        await anki_request("deleteNotes", {"notes": params.note_ids})
        return f"✅ Deleted {len(params.note_ids)} note(s) successfully."
    except Exception as e:
        return f"Error deleting notes: {str(e)}"


@mcp.tool(
    name="anki_manage_tags",
    annotations={
        "title": "Add or Remove Tags",
        "readOnlyHint": False,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False
    }
)
async def manage_tags(params: ManageTagsInput) -> str:
    """Add or remove tags from notes.
    
    Use action='add' to add tags or action='remove' to remove them.
    Tags should be space-separated.
    
    Returns:
        str: Result of the tag operation
    """
    try:
        action = "addTags" if params.action == "add" else "removeTags"
        await anki_request(action, {
            "notes": params.note_ids,
            "tags": params.tags
        })
        
        verb = "Added" if params.action == "add" else "Removed"
        return f"✅ {verb} tags '{params.tags}' for {len(params.note_ids)} note(s)."
        
    except Exception as e:
        return f"Error managing tags: {str(e)}"


@mcp.tool(
    name="anki_create_deck",
    annotations={
        "title": "Create Deck",
        "readOnlyHint": False,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False
    }
)
async def create_deck(params: CreateDeckInput) -> str:
    """Create a new deck.
    
    Use :: to create nested decks, e.g., 'Japanese::JLPT::N5'.
    If the deck already exists, this returns success without changes.
    
    Returns:
        str: Result of deck creation with deck ID
    """
    try:
        deck_id = await anki_request("createDeck", {"deck": params.deck_name})
        return f"✅ Deck '{params.deck_name}' created with ID: {deck_id}"
    except Exception as e:
        return f"Error creating deck: {str(e)}"


@mcp.tool(
    name="anki_get_deck_stats",
    annotations={
        "title": "Get Deck Statistics",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False
    }
)
async def get_deck_stats(params: GetDeckStatsInput) -> str:
    """Get statistics for a deck.
    
    Returns card counts including new, learning, and review cards.
    
    Returns:
        str: Deck statistics
    """
    try:
        # First get deck ID
        decks_and_ids = await anki_request("deckNamesAndIds")
        deck_id = decks_and_ids.get(params.deck_name)
        
        if deck_id is None:
            return f"❌ Deck '{params.deck_name}' not found."
        
        stats = await anki_request("getDeckStats", {"decks": [params.deck_name]})
        deck_stats = stats.get(str(deck_id), {})
        
        def format_markdown(data):
            lines = [
                f"## Statistics for '{params.deck_name}'",
                "",
                f"**Deck ID:** {deck_id}",
                f"**Total Cards:** {data.get('total_in_deck', 0)}",
                "",
                "### Due Today:",
                f"- New: {data.get('new_count', 0)}",
                f"- Learning: {data.get('learn_count', 0)}",
                f"- Review: {data.get('review_count', 0)}",
            ]
            return "\n".join(lines)
        
        return format_response(deck_stats, params.response_format, format_markdown)
        
    except Exception as e:
        return f"Error getting deck stats: {str(e)}"


@mcp.tool(
    name="anki_sync",
    annotations={
        "title": "Sync with AnkiWeb",
        "readOnlyHint": False,
        "destructiveHint": False,
        "idempotentHint": False,
        "openWorldHint": True
    }
)
async def sync(params: SyncInput) -> str:
    """Synchronize with AnkiWeb.
    
    Pushes local changes and pulls remote changes from AnkiWeb.
    Requires AnkiWeb account to be configured in Anki.
    
    Returns:
        str: Result of sync operation
    """
    try:
        await anki_request("sync")
        return "✅ Sync completed successfully!"
    except Exception as e:
        return f"Error syncing: {str(e)}"


@mcp.tool(
    name="anki_create_japanese_model",
    annotations={
        "title": "Create Japanese Vocabulary Model",
        "readOnlyHint": False,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False
    }
)
async def create_japanese_model(params: CreateJapaneseModelInput) -> str:
    """Create a specialized note model for Japanese vocabulary.
    
    Creates a note model with fields optimized for Japanese vocabulary:
    - Word (Japanese word)
    - Reading (hiragana/katakana)
    - Meaning (English translation)
    - Optional: Pitch Accent, Example Sentence, Example Translation,
      Part of Speech, JLPT Level
    
    Returns:
        str: Result of model creation
    """
    try:
        # Check if model already exists
        existing_models = await anki_request("modelNames")
        if params.model_name in existing_models:
            return f"⚠️ Model '{params.model_name}' already exists."
        
        # Build fields list
        fields = ["Word", "Reading", "Meaning"]
        if params.include_pitch_accent:
            fields.append("Pitch Accent")
        if params.include_example:
            fields.extend(["Example Sentence", "Example Translation"])
        if params.include_part_of_speech:
            fields.append("Part of Speech")
        if params.include_jlpt:
            fields.append("JLPT Level")
        
        # Build front template
        front_template = """
<div class="word">{{Word}}</div>
<div class="reading">{{Reading}}</div>
{{#Pitch Accent}}<div class="pitch">{{Pitch Accent}}</div>{{/Pitch Accent}}
"""
        
        # Build back template
        back_template = """
{{FrontSide}}
<hr id="answer">
<div class="meaning">{{Meaning}}</div>
{{#Part of Speech}}<div class="pos">{{Part of Speech}}</div>{{/Part of Speech}}
{{#JLPT Level}}<div class="jlpt">{{JLPT Level}}</div>{{/JLPT Level}}
{{#Example Sentence}}
<div class="example">
  <div class="jp">{{Example Sentence}}</div>
  {{#Example Translation}}<div class="en">{{Example Translation}}</div>{{/Example Translation}}
</div>
{{/Example Sentence}}
"""
        
        # CSS styling
        css = """
.card {
    font-family: "Hiragino Kaku Gothic Pro", "Meiryo", "MS Gothic", sans-serif;
    font-size: 24px;
    text-align: center;
    color: #333;
    background-color: #f9f9f9;
}
.word {
    font-size: 48px;
    font-weight: bold;
    margin: 20px 0;
}
.reading {
    font-size: 28px;
    color: #666;
}
.pitch {
    font-size: 18px;
    color: #888;
    margin-top: 10px;
}
.meaning {
    font-size: 28px;
    margin: 20px 0;
}
.pos {
    font-size: 16px;
    color: #888;
    font-style: italic;
}
.jlpt {
    font-size: 14px;
    color: #0066cc;
    margin-top: 10px;
}
.example {
    margin-top: 20px;
    padding: 15px;
    background-color: #fff;
    border-radius: 8px;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}
.example .jp {
    font-size: 20px;
    margin-bottom: 10px;
}
.example .en {
    font-size: 16px;
    color: #666;
}
"""
        
        # Create the model
        model_params = {
            "modelName": params.model_name,
            "inOrderFields": fields,
            "css": css,
            "cardTemplates": [
                {
                    "Name": "Recognition",
                    "Front": front_template,
                    "Back": back_template
                }
            ]
        }
        
        await anki_request("createModel", model_params)
        
        return (
            f"✅ Model '{params.model_name}' created successfully!\n\n"
            f"**Fields:** {', '.join(fields)}\n\n"
            "You can now use this model when creating Japanese vocabulary cards."
        )
        
    except Exception as e:
        return f"Error creating model: {str(e)}"


# ============================================================================
# Entry Point
# ============================================================================

if __name__ == "__main__":
    mcp.run()
