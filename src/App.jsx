import { useState, useEffect, useMemo } from "react";

export default function MusicApp() {
  const [songs, setSongs] = useState([]);
  const [page, setPage] = useState('explore');
  const [lastPlayed, setLastPlayed] = useState([]);
  const [selectedGenre, setSelectedGenre] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/processed_songs.json')
      .then(res => res.json())
      .then(data => { setSongs(data); setLoading(false); })
      .catch(err => { console.error('Failed to load songs:', err); setLoading(false); });
  }, []);

  const getAllGenres = () => [...new Set(songs.map(s => s.genre))].sort();

  const recommendations = useMemo(() => {
    if (!lastPlayed.length) return [];
    const songMap = Object.fromEntries(songs.map(s => [s.id, s]));
    const playedIds = new Set(lastPlayed.map(s => s.id));
    const scores = {};
    lastPlayed.forEach((song, idx) => {
      const weight = lastPlayed.length - idx;
      (song.similar || []).forEach((id, rank) => {
        if (!playedIds.has(id) && songMap[id]) {
          scores[id] = (scores[id] || 0) + weight * (8 - rank);
        }
      });
    });
    return Object.entries(scores)
      .sort(([, a], [, b]) => b - a)
      .map(([id]) => songMap[id])
      .filter(Boolean);
  }, [lastPlayed, songs]);

  function playSong(song) {
    setLastPlayed(prev => {
      const filtered = prev.filter(s => s.id !== song.id);
      return [song, ...filtered];
    });
  }

  const filteredSongs = songs.filter(s => {
    const matchGenre = selectedGenre === 'all' || s.genre === selectedGenre;
    const q = searchQuery.toLowerCase();
    const matchSearch = !q || s.name.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q);
    return matchGenre && matchSearch;
  });

  const navBtn = (p, label) => (
    <button onClick={() => setPage(p)} style={{
      padding: '8px 20px', borderRadius: 50, cursor: 'pointer', fontWeight: 600,
      fontSize: 13, border: 'none', fontFamily: 'inherit', transition: 'all 0.2s',
      background: page === p ? '#FF6B9D' : 'rgba(255,255,255,0.08)',
      color: page === p ? '#fff' : '#888',
      boxShadow: page === p ? '0 0 16px #FF6B9D55' : 'none',
    }}>
      {label}
      {p === 'recommendations' && recommendations.length > 0 && (
        <span style={{
          background: '#fff', color: '#FF6B9D', fontSize: 10,
          borderRadius: 10, padding: '1px 6px', marginLeft: 6, fontWeight: 700
        }}>{recommendations.length}</span>
      )}
    </button>
  );

  if (loading) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', justifyContent: 'center',
        alignItems: 'center', height: '100vh', background: '#0a0a0f', color: '#fff', gap: 16
      }}>
        <div style={{
          width: 40, height: 40, border: '3px solid #333',
          borderTop: '3px solid #FF6B9D', borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
        <p style={{ color: '#555' }}>Loading songs...</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', background: '#0a0a0f', minHeight: '100vh', color: '#fff' }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-thumb { background: #333; border-radius: 4px; }
        @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        .page { animation: fadeIn 0.3s ease; }
        .song-card:hover { transform: translateY(-4px) !important; }
        input::placeholder { color: #555; }
        input:focus { outline: none; border-color: #FF6B9D !important; }
        select:focus { outline: none; }
        select option { background: #1a1a1a; }
      `}</style>

      {/* NAVBAR */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 50,
        background: 'rgba(10,10,15,0.92)', backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '0 30px'
      }}>
        <div style={{
          maxWidth: 1200, margin: '0 auto', display: 'flex',
          alignItems: 'center', height: 62, gap: 10
        }}>
          <div style={{ fontWeight: 800, fontSize: 20, letterSpacing: -0.5, marginRight: 8 }}>
            <span style={{ color: '#FF6B9D' }}>&#9834;</span> RHYTHMIQ
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {navBtn('explore', 'Explore')}
            {navBtn('history', 'History')}
            {navBtn('recommendations', 'Recommendations')}
            {navBtn('about', 'About')}
          </div>
          <div style={{ flex: 1 }} />
          <span style={{ fontSize: 12, color: '#444' }}>
            {songs.length} tracks &middot; {getAllGenres().length} genres
          </span>
        </div>
      </div>

      {/* CONTENT */}
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '30px' }}>

        {/* ===== EXPLORE ===== */}
        {page === 'explore' && (
          <div className="page">
            <h1 style={{
              fontSize: 32, fontWeight: 800, letterSpacing: -1, marginBottom: 6,
              background: 'linear-gradient(135deg,#fff,#555)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
            }}>Explore Music</h1>
            <p style={{ color: '#555', fontSize: 13, marginBottom: 24 }}>
              {songs.length} tracks &middot; {getAllGenres().length} genres &middot; Cosine Similarity + KNN
              {lastPlayed.length > 0 && (
                <span style={{ color: '#FF6B9D', marginLeft: 10 }}>
                  &#9834; {lastPlayed.length} played
                </span>
              )}
            </p>

            <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
              <select value={selectedGenre} onChange={e => setSelectedGenre(e.target.value)}
                style={{
                  padding: '9px 14px', borderRadius: 10,
                  border: '1px solid rgba(255,255,255,0.1)',
                  background: 'rgba(255,255,255,0.06)', color: '#ccc',
                  fontSize: 13, fontFamily: 'inherit', cursor: 'pointer'
                }}>
                <option value="all">All Genres</option>
                {getAllGenres().map(g => <option key={g} value={g}>{g}</option>)}
              </select>
              <input
                type="text" placeholder="Search songs or artists..."
                value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                style={{
                  padding: '9px 16px', borderRadius: 10, width: 280,
                  border: '1px solid rgba(255,255,255,0.1)',
                  background: 'rgba(255,255,255,0.06)', color: '#fff',
                  fontSize: 13, fontFamily: 'inherit'
                }}
              />
            </div>

            <p style={{ color: '#444', fontSize: 12, marginBottom: 18 }}>
              Showing {filteredSongs.length} of {songs.length} songs
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 14 }}>
              {filteredSongs.map(song => (
                <SongCard key={song.id} song={song} onPlay={playSong} />
              ))}
            </div>
          </div>
        )}

        {/* ===== HISTORY ===== */}
        {page === 'history' && (
          <div className="page">
            <h1 style={{
              fontSize: 32, fontWeight: 800, letterSpacing: -1, marginBottom: 6,
              background: 'linear-gradient(135deg,#fff,#555)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
            }}>Listening History</h1>
            <p style={{ color: '#555', fontSize: 13, marginBottom: 24 }}>Songs played this session</p>

            {lastPlayed.length === 0 ? (
              <div style={{
                textAlign: 'center', padding: '80px 20px',
                background: 'rgba(255,255,255,0.02)', borderRadius: 20,
                border: '1px solid rgba(255,255,255,0.06)'
              }}>
                <div style={{ fontSize: 48, marginBottom: 14 }}>&#9834;</div>
                <h3 style={{ color: '#555', fontWeight: 600, marginBottom: 8 }}>No history yet</h3>
                <p style={{ color: '#333', fontSize: 13, marginBottom: 20 }}>
                  Go to Explore and click songs to start
                </p>
                <button onClick={() => setPage('explore')} style={{
                  padding: '10px 24px', background: '#FF6B9D', border: 'none',
                  borderRadius: 50, color: '#fff', fontWeight: 700,
                  cursor: 'pointer', fontSize: 13, fontFamily: 'inherit'
                }}>Go to Explore</button>
              </div>
            ) : (
              <>
                <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
                  <button onClick={() => setLastPlayed([])} style={{
                    background: 'transparent', border: '1px solid #333',
                    borderRadius: 8, color: '#555', fontSize: 12,
                    padding: '5px 14px', cursor: 'pointer', fontFamily: 'inherit'
                  }}>Clear History</button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 14 }}>
                  {lastPlayed.map((song, idx) => (
                    <SongCard key={song.id + idx} song={song} onPlay={playSong} />
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* ===== RECOMMENDATIONS ===== */}
        {page === 'recommendations' && (
          <div className="page">
            <h1 style={{
              fontSize: 32, fontWeight: 800, letterSpacing: -1, marginBottom: 6,
              background: 'linear-gradient(135deg,#FF6B9D,#FFD700)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
            }}>For You</h1>
            <p style={{ color: '#555', fontSize: 13, marginBottom: 24 }}>
              Content-Based Filtering &middot; Cosine Similarity &middot; K-Nearest Neighbours
            </p>

            {lastPlayed.length === 0 ? (
              <div style={{
                textAlign: 'center', padding: '80px 20px',
                background: 'rgba(255,255,255,0.02)', borderRadius: 20,
                border: '1px solid rgba(255,255,255,0.06)'
              }}>
                <div style={{ fontSize: 48, marginBottom: 14 }}>&#9834;</div>
                <h3 style={{ color: '#555', fontWeight: 600, marginBottom: 8 }}>No recommendations yet</h3>
                <p style={{ color: '#333', fontSize: 13, marginBottom: 20 }}>
                  Play songs in Explore to get personalised picks
                </p>
                <button onClick={() => setPage('explore')} style={{
                  padding: '10px 24px', background: '#FF6B9D', border: 'none',
                  borderRadius: 50, color: '#fff', fontWeight: 700,
                  cursor: 'pointer', fontSize: 13, fontFamily: 'inherit'
                }}>Go to Explore</button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 14 }}>
                {recommendations.map(song => (
                  <SongCard key={song.id} song={song} onPlay={playSong} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ===== ABOUT ===== */}
        {page === 'about' && (
          <div className="page">
            <h1 style={{
              fontSize: 32, fontWeight: 800, letterSpacing: -1, marginBottom: 6,
              background: 'linear-gradient(135deg,#fff,#555)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
            }}>About RHYTHMIQ</h1>
            <p style={{ color: '#555', fontSize: 13, marginBottom: 30 }}>
              How the recommendation system works
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              {[
                {
                  title: 'Dataset',
                  color: '#4ECDC4',
                  items: [
                    'Source: Spotify Tracks Dataset (Kaggle)',
                    'Original: 114,000 songs across 114 genres',
                    'Curated: ' + songs.length + ' songs (top 3 per genre)',
                  ]
                },
                {
                  title: 'Audio Features Used',
                  color: '#FF6B9D',
                  items: [
                    'Danceability — how suitable for dancing (0-1)',
                    'Energy — intensity and activity level (0-1)',
                    'Valence — musical mood, happy vs sad (0-1)',
                    'Tempo — beats per minute (BPM)',
                    'Acousticness, Speechiness, Liveness, Loudness',
                  ]
                },
                {
                  title: 'Algorithm Steps',
                  color: '#FFD700',
                  items: [
                    'Step 1: Normalize all features with MinMaxScaler',
                    'Step 2: Compute 342x342 cosine similarity matrix',
                    'Step 3: Store 8 nearest neighbours per song (KNN)',
                    'Step 4: Weight by recency and rank, return top 20',
                  ]
                },
                {
                  title: 'Key Concepts',
                  color: '#9370DB',
                  items: [
                    'Content-Based Filtering: uses song features not user ratings',
                    'Cosine Similarity: angle between two feature vectors',
                    'K-Nearest Neighbours: K=8 closest songs stored per track',
                    'MinMax Normalization: gives equal weight to all features',
                  ]
                },
              ].map(card => (
                <div key={card.title} style={{
                  background: 'rgba(255,255,255,0.03)', borderRadius: 16,
                  border: `1px solid ${card.color}33`, padding: 24
                }}>
                  <h3 style={{ color: card.color, fontSize: 15, fontWeight: 700, marginBottom: 14 }}>
                    {card.title}
                  </h3>
                  {card.items.map((item, i) => (
                    <p key={i} style={{
                      color: '#666', fontSize: 13, lineHeight: 1.8,
                      paddingLeft: 14, position: 'relative'
                    }}>
                      <span style={{ position: 'absolute', left: 0, color: card.color }}>•</span>
                      {item}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SongCard({ song, onPlay }) {
  const color = song.color || '#6366F1';
  const [hov, setHov] = useState(false);

  function getInitials(name) {
    return name.split(' ').slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
  }

  return (
    <div
      className="song-card"
      onClick={() => onPlay(song)}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        padding: 14, borderRadius: 14, cursor: 'pointer',
        background: hov
          ? `linear-gradient(145deg, ${color}18, rgba(255,255,255,0.04))`
          : 'rgba(255,255,255,0.03)',
        border: `1px solid ${hov ? color + '55' : 'rgba(255,255,255,0.07)'}`,
        boxShadow: hov ? `0 8px 28px ${color}22` : 'none',
        transition: 'all 0.25s',
      }}>
      {/* Album Art */}
      <div style={{
        width: '100%', aspectRatio: '1', borderRadius: 10, marginBottom: 12,
        background: `linear-gradient(135deg, ${color}55, ${color}18)`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 26, fontWeight: 800, color: color,
        border: `1px solid ${color}33`,
      }}>
        {getInitials(song.name)}
      </div>

      <p style={{
        fontWeight: 700, fontSize: 13, color: hov ? color : '#eee',
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        marginBottom: 4, transition: 'color 0.2s'
      }}>{song.name}</p>

      <p style={{
        fontSize: 11, color: '#666', marginBottom: 8,
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
      }}>{song.artist}</p>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <span style={{
          fontSize: 10, color: color, background: `${color}22`,
          padding: '2px 8px', borderRadius: 20, fontWeight: 600
        }}>{song.genre}</span>
        <span style={{ fontSize: 10, color: '#555' }}>{song.duration}</span>
      </div>

      {/* Feature Bars */}
      <div style={{ display: 'flex', gap: 4 }}>
        {Object.entries(song.features || {}).slice(0, 3).map(([k, v]) => (
          <div key={k} style={{ flex: 1 }}>
            <div style={{ fontSize: 8, color: '#444', marginBottom: 2, textTransform: 'uppercase' }}>
              {k.slice(0, 5)}
            </div>
            <div style={{ height: 2, borderRadius: 2, background: 'rgba(255,255,255,0.08)' }}>
              <div style={{
                height: '100%', width: `${Math.min(v, 1) * 100}%`,
                background: color, borderRadius: 2
              }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
