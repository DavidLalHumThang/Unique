import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── Types ───────────────────────────────────────────────────────────────────

type Note = {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
};

// ─── Storage helpers ──────────────────────────────────────────────────────────

const STORAGE_KEY = 'unique_notes';

async function loadNotes(): Promise<Note[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function saveNotes(notes: Note[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [hasLoadedNotes, setHasLoadedNotes] = useState(false);
  const notesRef = useRef<Note[]>([]);

  useEffect(() => {
    loadNotes().then(storedNotes => {
      setNotes(storedNotes);
      setHasLoadedNotes(true);
    });
  }, []);

  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  const selectedNote = notes.find(n => n.id === selectedId) ?? null;

  const saveCurrentNote = useCallback(async () => {
    if (!selectedId) return;
    const currentNotes = notesRef.current;
    const nextTitle = title.trim() || 'Untitled';
    const selectedNoteToSave = currentNotes.find(n => n.id === selectedId);

    if (
      selectedNoteToSave &&
      selectedNoteToSave.title === nextTitle &&
      selectedNoteToSave.body === body
    ) {
      return;
    }

    const updated = currentNotes.map(n =>
      n.id === selectedId
        ? { ...n, title: nextTitle, body, updatedAt: new Date().toISOString() }
        : n,
    );
    notesRef.current = updated;
    setNotes(updated);
    await saveNotes(updated);
  }, [selectedId, title, body]);

  useEffect(() => {
    if (!hasLoadedNotes || !selectedId) return;

    const autosaveTimer = setTimeout(() => {
      saveCurrentNote();
    }, 400);

    return () => clearTimeout(autosaveTimer);
  }, [hasLoadedNotes, selectedId, title, body, saveCurrentNote]);

  const selectNote = async (note: Note) => {
    await saveCurrentNote();
    setSelectedId(note.id);
    setTitle(note.title);
    setBody(note.body);
  };

  const createNote = async () => {
    await saveCurrentNote();

    const newNote: Note = {
      id: Date.now().toString(),
      title: 'New Note',
      body: '',
      updatedAt: new Date().toISOString(),
    };
    const updated = [newNote, ...notesRef.current];
    notesRef.current = updated;
    setNotes(updated);
    await saveNotes(updated);
    setSelectedId(newNote.id);
    setTitle(newNote.title);
    setBody(newNote.body);
  };

  const deleteNote = () => {
    if (!selectedId) return;
    Alert.alert('Delete Note', 'Are you sure you want to delete this note?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const updated = notesRef.current.filter(n => n.id !== selectedId);
          notesRef.current = updated;
          setNotes(updated);
          await saveNotes(updated);
          setSelectedId(null);
          setTitle('');
          setBody('');
        },
      },
    ]);
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <View style={styles.root}>
      {/* ── Sidebar ── */}
      <View style={styles.sidebar}>
        <View style={styles.sidebarHeader}>
          <Text style={styles.appTitle}>Unique</Text>
          <TouchableOpacity style={styles.newBtn} onPress={createNote}>
            <Text style={styles.newBtnText}>＋</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          data={notes}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.noteItem, item.id === selectedId && styles.noteItemActive]}
              onPress={() => selectNote(item)}
            >
              <Text
                style={[styles.noteItemTitle, item.id === selectedId && styles.noteItemTitleActive]}
                numberOfLines={1}
              >
                {item.title || 'Untitled'}
              </Text>
              <Text style={styles.noteItemDate}>{formatDate(item.updatedAt)}</Text>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyList}>No notes yet.{'\n'}Tap ＋ to create one.</Text>
          }
        />
      </View>

      {/* ── Editor ── */}
      <View style={styles.editor}>
        {selectedNote ? (
          <>
            <View style={styles.editorToolbar}>
              <TextInput
                style={styles.titleInput}
                value={title}
                onChangeText={setTitle}
                onBlur={saveCurrentNote}
                placeholder="Note title"
                placeholderTextColor="#999"
              />
              <TouchableOpacity style={styles.saveBtn} onPress={saveCurrentNote}>
                <Text style={styles.saveBtnText}>Save</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteBtn} onPress={deleteNote}>
                <Text style={styles.deleteBtnText}>Delete</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.bodyInput}
              value={body}
              onChangeText={setBody}
              onBlur={saveCurrentNote}
              placeholder="Start writing…"
              placeholderTextColor="#aaa"
              multiline
              textAlignVertical="top"
            />
          </>
        ) : (
          <View style={styles.emptyEditor}>
            <Text style={styles.emptyEditorText}>Select a note or create a new one.</Text>
          </View>
        )}
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const SIDEBAR_BG = '#1e1e1e';
const EDITOR_BG = '#252525';
const ACCENT = '#f5a623';
const TEXT_PRIMARY = '#f0f0f0';
const TEXT_SECONDARY = '#888';

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', backgroundColor: EDITOR_BG },
  sidebar: { width: 240, backgroundColor: SIDEBAR_BG, borderRightWidth: 1, borderRightColor: '#333' },
  sidebarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#333' },
  appTitle: { fontSize: 18, fontWeight: '700', color: TEXT_PRIMARY, letterSpacing: 0.5 },
  newBtn: { width: 28, height: 28, borderRadius: 6, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center' },
  newBtnText: { color: '#fff', fontSize: 18, lineHeight: 22 },
  noteItem: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#2a2a2a' },
  noteItemActive: { backgroundColor: '#2d2d2d', borderLeftWidth: 3, borderLeftColor: ACCENT },
  noteItemTitle: { fontSize: 14, fontWeight: '500', color: TEXT_PRIMARY, marginBottom: 2 },
  noteItemTitleActive: { color: ACCENT },
  noteItemDate: { fontSize: 11, color: TEXT_SECONDARY },
  emptyList: { color: TEXT_SECONDARY, fontSize: 13, textAlign: 'center', marginTop: 40, lineHeight: 22 },
  editor: { flex: 1, flexDirection: 'column' },
  editorToolbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#333' },
  titleInput: { flex: 1, fontSize: 20, fontWeight: '600', color: TEXT_PRIMARY, marginRight: 12 },
  saveBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, backgroundColor: ACCENT, marginRight: 8 },
  saveBtnText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  deleteBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, backgroundColor: '#3a1a1a' },
  deleteBtnText: { color: '#e05252', fontSize: 13, fontWeight: '500' },
  bodyInput: { flex: 1, fontSize: 15, color: TEXT_PRIMARY, lineHeight: 24, padding: 20 },
  emptyEditor: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyEditorText: { color: TEXT_SECONDARY, fontSize: 15 },
});
