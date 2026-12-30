import React from 'react';

import { StageDockingProvider } from '../sdk';
import Header from './Header';
import Stage from './Stage';
import './style.css';

const Room = () => (
  <main className="plugNmeet-app overflow-hidden h-full flex flex-col" aria-label="Main content">
    <Header />
    <StageDockingProvider webcamStrip>
      <Stage />
    </StageDockingProvider>
  </main>
);

export default Room;
