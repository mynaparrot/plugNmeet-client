import React from 'react';

import Footer from '../../components/footer';
import Header from '../../components/header';
import MainArea from '../../components/main-area';

const DefaultRoomLayout = () => (
  <main className="plugNmeet-app overflow-hidden h-full flex flex-col" aria-label="Main content">
    <Header />
    <MainArea />
    <Footer />
  </main>
);

export default DefaultRoomLayout;
