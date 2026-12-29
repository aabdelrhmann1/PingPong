const roomList = document.getElementById('room-list');
const refreshButton = document.getElementById('refresh-rooms-button');

async function fetchRooms() {
    const response = await fetch('/rooms');
    if (!response.ok) {
        throw new Error(`Failed to fetch rooms: ${response.status}`);
    }

    return response.json();
}

function renderRooms(rooms) {
    roomList.replaceChildren();

    if (rooms.length === 0) {
        const message = document.createElement('p');
        message.className = 'room-message';
        message.textContent = 'No available rooms right now.';
        roomList.append(message);
        return;
    }

    for (const room of rooms) {
        const card = document.createElement('article');
        card.className = 'room-card';

        const status = document.createElement('div');
        status.className = 'room-status';

        const statusDot = document.createElement('span');
        statusDot.className = 'status-dot';

        const statusText = document.createElement('span');
        statusText.textContent = 'Waiting';
        status.append(statusDot, statusText);

        const title = document.createElement('h2');
        title.textContent = room.name;

        const meta = document.createElement('p');
        meta.className = 'room-meta';
        meta.textContent = `${room.players} / ${room.capacity} players`;

        const joinLink = document.createElement('a');
        joinLink.className = 'join-button';
        joinLink.href = `./game.html?room=${encodeURIComponent(room.name)}`;
        joinLink.textContent = 'Join Room';

        card.append(status, title, meta, joinLink);
        roomList.append(card);
    }
}

async function loadRooms() {
    refreshButton.disabled = true;
    try {
        renderRooms(await fetchRooms());
    } catch (error) {
        const message = document.createElement('p');
        message.className = 'room-message';
        message.textContent = 'Could not load rooms. Please try again later.';
        roomList.replaceChildren(message);
        console.error(error);
    } finally {
        refreshButton.disabled = false;
    }
}

refreshButton.addEventListener('click', loadRooms);
loadRooms();
