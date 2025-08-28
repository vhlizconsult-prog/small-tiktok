// Basic SPA-ish behavior with SWA auth + Functions API
const grid = document.getElementById('grid');
const tpl = document.getElementById('cardTpl');
const playerDlg = document.getElementById('playerDlg');
const commentsDlg = document.getElementById('commentsDlg');
const player = document.getElementById('player');
const closePlayer = document.getElementById('closePlayer');
const loginBtn = document.getElementById('loginBtn');
const logoutBtn = document.getElementById('logoutBtn');
const creatorLink = document.getElementById('creatorLink');
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');

const creatorStudio = document.getElementById('creatorStudio');
const uploadForm = document.getElementById('uploadForm');

let user = null;
let currentVideo = null;

async function me() {
  const r = await fetch('/.auth/me', { cache: 'no-store' });
  if (!r.ok) return null;
  const j = await r.json();
  return j?.clientPrincipal || null;
}

function showAuth(u) {
  user = u;
  if (user) {
    loginBtn.classList.add('hidden');
    logoutBtn.classList.remove('hidden');
    if (user.userRoles?.includes('creator')) {
      creatorLink.classList.remove('hidden');
      // If user navigates to /creator/, reveal studio
      if (location.pathname.startsWith('/creator')) {
        creatorStudio.classList.remove('hidden');
      }
    }
  } else {
    loginBtn.classList.remove('hidden');
    logoutBtn.classList.add('hidden');
    creatorLink.classList.add('hidden');
  }
}

async function loadVideos(q='') {
  grid.innerHTML = 'Loading…';
  const url = new URL('/api/ListVideos', location.origin);
  if (q) url.searchParams.set('q', q);
  const r = await fetch(url);
  const data = await r.json();
  grid.innerHTML = '';
  if (!data || data.length === 0) {
    grid.innerHTML = '<p>No videos yet.</p>';
    return;
  }
  data.forEach(v => {
    const node = tpl.content.cloneNode(true);
    node.querySelector('.title').textContent = v.title;
    node.querySelector('.genre').textContent = v.genre;
    node.querySelector('.age').textContent = v.ageRating;
    node.querySelector('.publisher').textContent = v.publisher;
    node.querySelector('.thumb').src = v.thumbUrl;
    node.querySelector('.play').addEventListener('click', () => playVideo(v));
    node.querySelector('.comment').addEventListener('click', () => openComments(v));
    grid.appendChild(node);
  });
}

async function playVideo(v) {
  currentVideo = v;
  const r = await fetch(`/api/GetVideoUrl?id=${encodeURIComponent(v.id)}`);
  const j = await r.json();
  player.src = j.url;
  playerDlg.showModal();
}
closePlayer.addEventListener('click', () => {
  player.pause();
  player.removeAttribute('src');
  playerDlg.close();
});

// Comments
const commentsTitle = document.getElementById('commentsTitle');
const commentsList = document.getElementById('commentsList');
const commentText = document.getElementById('commentText');
const postCommentBtn = document.getElementById('postCommentBtn');
const ratingInput = document.getElementById('ratingInput');
const closeComments = document.getElementById('closeComments');

async function openComments(v) {
  currentVideo = v;
  commentsTitle.textContent = `Comments — ${v.title}`;
  await refreshComments();
  commentsDlg.showModal();
}
closeComments.addEventListener('click', () => commentsDlg.close());

async function refreshComments() {
  commentsList.innerHTML = 'Loading…';
  const r = await fetch(`/api/GetComments?id=${encodeURIComponent(currentVideo.id)}`);
  const data = await r.json();
  commentsList.innerHTML = '';
  data.forEach(c => {
    const div = document.createElement('div');
    div.className = 'comment-item';
    div.innerHTML = `<strong>${c.username || 'User'}</strong> <span class="small">(${new Date(c.createdAt).toLocaleString()})</span>
      <div>${escapeHtml(c.text)}</div>
      <div class="small">Rating: ${c.rating || '-'}</div>`;
    commentsList.appendChild(div);
  });
}

postCommentBtn.addEventListener('click', async () => {
  const text = commentText.value.trim();
  if (!text) return alert('Write something first.');
  const rating = parseInt(ratingInput.value || '5', 10);
  const r = await fetch('/api/PostComment', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ id: currentVideo.id, text, rating })
  });
  if (!r.ok) {
    if (r.status === 401) return location.href='/.auth/login';
    const msg = await r.text();
    alert('Failed: ' + msg);
    return;
  }
  commentText.value='';
  await refreshComments();
});

// Search
searchBtn.addEventListener('click', () => loadVideos(searchInput.value.trim()));
searchInput.addEventListener('keydown', (e)=> { if (e.key==='Enter') loadVideos(searchInput.value.trim()) });

// Auth buttons
loginBtn.addEventListener('click', () => location.href='/.auth/login');
logoutBtn.addEventListener('click', () => location.href='/.auth/logout');

// Creator upload flow
if (uploadForm) {
  uploadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = document.getElementById('videoFile').files[0];
    if (!file || file.type !== 'video/mp4') return alert('Please choose an MP4 file.');

    const meta = {
      title: document.getElementById('title').value.trim(),
      publisher: document.getElementById('publisher').value.trim(),
      producer: document.getElementById('producer').value.trim(),
      genre: document.getElementById('genre').value.trim(),
      ageRating: document.getElementById('age').value.trim()
    };

    // 1) Ask server for upload SAS
    const res1 = await fetch('/api/GetSasUpload', { method: 'POST' });
    if (!res1.ok) {
      if (res1.status === 401 || res1.status === 403) return alert('Creator role required.');
      return alert('Failed to get upload token.');
    }
    const sas = await res1.json();

    // 2) Capture a thumbnail from first frame
    const thumbBlob = await captureThumbnail(file).catch(()=>null);

    // 3) Upload video via SAS PUT
    await fetch(sas.videoUrl, { method:'PUT', headers: {'x-ms-blob-type':'BlockBlob', 'Content-Type': 'video/mp4'}, body: file });

    // 4) Upload thumbnail if available
    if (thumbBlob) {
      await fetch(sas.thumbUrl, { method:'PUT', headers: {'x-ms-blob-type':'BlockBlob', 'Content-Type': 'image/jpeg'}, body: thumbBlob });
    }

    // 5) Finalize metadata
    const res2 = await fetch('/api/FinalizeUpload', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ ...meta, blobName: sas.blobName, thumbBlobName: sas.thumbBlobName })
    });
    if (!res2.ok) {
      const msg = await res2.text();
      return alert('Finalize failed: ' + msg);
    }
    alert('Upload complete!');
    location.href = '/';
  });
}

async function captureThumbnail(file) {
  return new Promise(async (resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.src = URL.createObjectURL(file);
    video.onloadeddata = () => {
      try {
        video.currentTime = 0.1;
      } catch { /* ignore */ }
    };
    video.onseeked = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640; canvas.height = 360;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(b => b ? resolve(b) : reject(new Error('thumb toBlob failed')), 'image/jpeg', 0.8);
      URL.revokeObjectURL(video.src);
    };
    video.onerror = reject;
  });
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",""":"&quot;","'":"&#039;"}[c]));
}

// init
(async () => {
  showAuth(await me());
  await loadVideos();

  // If user manually navigates to /creator/ and has role, show studio
  if (location.pathname.startsWith('/creator')) {
    creatorStudio.classList.remove('hidden');
  }
})();
