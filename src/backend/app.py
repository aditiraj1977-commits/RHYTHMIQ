import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import MinMaxScaler

SCRIPT_DIR = Path(__file__).resolve().parent
DATA_PATH = SCRIPT_DIR / 'spotify-tracks-dataset.csv'
OUTPUT_PATH = SCRIPT_DIR.parents[2] / 'public' / 'processed_songs.json'

# -------------------------------------------------------------
# STEP 1 — LOAD DATASET
# -------------------------------------------------------------
# Dataset: Spotify Tracks Dataset (114,000 songs, 114 genres)
# Download from: https://www.kaggle.com/datasets/maharshipandya/-spotify-tracks-dataset

print(f"Loading dataset from {DATA_PATH}...")
df = pd.read_csv(DATA_PATH)
print(f"Total songs loaded: {len(df)}")
print(f"Columns: {list(df.columns)}")


# -------------------------------------------------------------
# STEP 2 — DATA PREPROCESSING
# -------------------------------------------------------------

# Remove duplicate songs (same name + artist), keep highest popularity
df = df.sort_values('popularity', ascending=False)
df = df.drop_duplicates(subset=['track_name', 'artists']).copy()
print(f"\nAfter removing duplicates: {len(df)} songs")

# Sample top 3 most popular songs from each genre
# This gives us a diverse, curated dataset of ~342 songs
genres = df['track_genre'].unique()
frames = []
for genre in genres:
    top3 = df[df['track_genre'] == genre].nlargest(3, 'popularity')
    frames.append(top3)

sampled = pd.concat(frames)
sampled = sampled.drop_duplicates(subset=['track_id'])
sampled = sampled.reset_index(drop=True)
print(f"After sampling top 3 per genre: {len(sampled)} songs")
print(f"Genres covered: {sampled['track_genre'].nunique()}")


# -------------------------------------------------------------
# STEP 3 — FEATURE SELECTION
# -------------------------------------------------------------
# These 9 features describe the AUDIO CHARACTER of a song
# We ignore metadata like artist name, genre label, track ID
# because those don't describe how a song actually sounds

feature_cols = [
    'danceability',      # How suitable for dancing (0.0 - 1.0)
    'energy',            # Intensity and activity level (0.0 - 1.0)
    'loudness',          # Overall loudness in dB (-60 to 0)
    'speechiness',       # Presence of spoken words (0.0 - 1.0)
    'acousticness',      # How acoustic the song is (0.0 - 1.0)
    'instrumentalness',  # Predicts if no vocals (0.0 - 1.0)
    'liveness',          # Presence of live audience (0.0 - 1.0)
    'valence',           # Musical positiveness/mood (0.0 - 1.0)
    'tempo'              # Beats per minute (BPM)
]

print(f"\nFeatures selected: {feature_cols}")


# -------------------------------------------------------------
# STEP 4 — NORMALIZATION (MinMax Scaling)
# -------------------------------------------------------------
# Problem: tempo is 80-180, but danceability is 0-1
# If we don't normalize, tempo will DOMINATE the similarity
# MinMaxScaler brings ALL features to range [0, 1]
# So every feature gets EQUAL importance

scaler = MinMaxScaler()
feature_matrix = scaler.fit_transform(sampled[feature_cols].fillna(0))

print(f"\nFeature matrix shape: {feature_matrix.shape}")
print("(rows = songs, columns = features)")
print(f"\nSample normalized features for first song:")
print(f"  Song: {sampled.iloc[0]['track_name']}")
for i, col in enumerate(feature_cols):
    print(f"  {col:20s}: {feature_matrix[0][i]:.3f}")


# -------------------------------------------------------------
# STEP 5 — COSINE SIMILARITY
# -------------------------------------------------------------
# Think of each song as a VECTOR in 9D space
# Cosine similarity measures the ANGLE between two vectors
#
# Formula: cos(θ) = (A · B) / (||A|| × ||B||)
#
# Result: 0 to 1
#   1.0 = songs are very similar (same direction)
#   0.0 = songs are completely different (perpendicular)

print("\nComputing cosine similarity matrix...")
similarity_matrix = cosine_similarity(feature_matrix)

print(f"Similarity matrix shape: {similarity_matrix.shape}")
print(f"(It's a {len(sampled)}×{len(sampled)} matrix)")

# Show example similarity scores
song_a = sampled.iloc[0]['track_name']
song_b = sampled.iloc[1]['track_name']
song_c = sampled.iloc[2]['track_name']
print(f"\nSample similarity scores:")
print(f"  '{song_a}' vs '{song_b}': {similarity_matrix[0][1]:.3f}")
print(f"  '{song_a}' vs '{song_c}': {similarity_matrix[0][2]:.3f}")


# -------------------------------------------------------------
# STEP 6 — K-NEAREST NEIGHBOURS (KNN)
# -------------------------------------------------------------
# For each song, find its K most similar songs
# K = 8 (we store 8 nearest neighbours per song)
#
# How: sort similarity scores descending, take top K
# (skip index 0 because that's the song itself — similarity = 1.0)

K = 8
print(f"\nFinding {K} nearest neighbours for each song...")

all_similar = []
for i in range(len(sampled)):
    # Get similarity scores for song i vs all other songs
    sim_scores = list(enumerate(similarity_matrix[i]))

    # Sort by similarity score, highest first
    sim_scores = sorted(sim_scores, key=lambda x: x[1], reverse=True)

    # Skip index 0 (the song itself), take next K
    top_k = sim_scores[1 : K + 1]

    # Get the track IDs of nearest neighbours
    similar_ids = [sampled.iloc[j]['track_id'] for j, score in top_k]
    all_similar.append(similar_ids)

print(f"Nearest neighbours computed for all {len(sampled)} songs")

# Show example
example_song = sampled.iloc[0]['track_name']
print(f"\nNearest neighbours for '{example_song}':")
for sid in all_similar[0]:
    match = sampled[sampled['track_id'] == sid]
    if not match.empty:
        print(f"  → {match.iloc[0]['track_name']} ({match.iloc[0]['track_genre']})")


# -------------------------------------------------------------
# STEP 7 — CONTENT-BASED FILTERING EXPLAINED
# -------------------------------------------------------------
# Content-Based Filtering = recommend based on ITEM FEATURES
# (not based on what other users liked)
#
# Our approach:
#   1. Each song has 9 audio features (content)
#   2. We find songs with similar content (cosine similarity + KNN)
#   3. When user plays a song → recommend its similar songs
#
# Advantage: No need for user data or ratings
# Limitation: Can't discover completely different genres


# -------------------------------------------------------------
# STEP 8 — BUILD FINAL DATASET & EXPORT
# -------------------------------------------------------------
GENRE_COLORS = {
    'pop': '#FF6B9D', 'rock': '#FF4444', 'hip-hop': '#FFD700',
    'jazz': '#4ECDC4', 'electronic': '#00D4FF', 'r-n-b': '#FF8C42',
    'indie': '#A8E6CF', 'classical': '#DDA0DD', 'country': '#F4A460',
    'metal': '#888888', 'latin': '#FF6347', 'blues': '#4169E1',
    'soul': '#FF69B4', 'reggae': '#32CD32', 'punk': '#FF1493',
    'disco': '#FFD700', 'ambient': '#87CEEB', 'acoustic': '#DEB887',
    'alternative': '#9370DB', 'dance': '#00FA9A',
}

print("\nBuilding final dataset...")
songs = []
for i in range(len(sampled)):
    row = sampled.iloc[i]

    # Format duration from milliseconds
    ms = int(row['duration_ms'])
    mins = ms // 60000
    secs = (ms % 60000) // 1000

    song = {
        'id':         str(row['track_id']),
        'name':       str(row['track_name']),
        'artist':     str(row['artists']).replace(';', ', '),
        'album':      str(row['album_name']),
        'genre':      str(row['track_genre']),
        'popularity': int(row['popularity']),
        'duration':   f"{mins}:{secs:02d}",
        'explicit':   bool(row['explicit']),
        'features': {
            'danceability': round(float(row['danceability']), 3),
            'energy':       round(float(row['energy']), 3),
            'valence':      round(float(row['valence']), 3),
            'tempo':        round(float(row['tempo']), 1),
            'acousticness': round(float(row['acousticness']), 3),
        },
        'similar': all_similar[i],          # 8 nearest neighbours (KNN)
        'color':   GENRE_COLORS.get(str(row['track_genre']), '#6366F1')
    }
    songs.append(song)

# Save to JSON (this gets embedded into the React app)
OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
with open(OUTPUT_PATH, 'w', encoding='utf-8') as f:
    json.dump(songs, f, indent=2)

print(f"\n✅ Done! Saved {len(songs)} songs to {OUTPUT_PATH}")
print(f"   This JSON is embedded into music_app.jsx for the web app")


# -------------------------------------------------------------
# STEP 9 — QUICK STATS SUMMARY
# -------------------------------------------------------------
print("\n" + "="*50)
print("  SUMMARY")
print("="*50)
print(f"  Original dataset  : 114,000 songs")
print(f"  After sampling    : {len(songs)} songs")
print(f"  Genres covered    : {sampled['track_genre'].nunique()}")
print(f"  Features used     : {len(feature_cols)}")
print(f"  K (neighbours)    : {K}")
print(f"  Similarity method : Cosine Similarity")
print(f"  Algorithm         : K-Nearest Neighbours")
print(f"  Filtering type    : Content-Based Filtering")
print("="*50)
