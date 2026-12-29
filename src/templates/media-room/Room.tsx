import React from 'react';

import Header from './Header';
import Stage from './Stage';
import './style.css';

const Room = () => (
  <main className="plugNmeet-app overflow-hidden h-full flex flex-col" aria-label="Main content">
    <Header />
    <Stage />
  </main>
);

export default Room;
