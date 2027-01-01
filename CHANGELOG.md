# Changelog

## [2.7.0](https://github.com/mynaparrot/plugNmeet-client/compare/v2.6.1...v2.7.0) (2027-01-01)


### Features

* add extensible room templates with live sync and recorder support ([#1187](https://github.com/mynaparrot/plugNmeet-client/issues/1187)) ([9a8190c](https://github.com/mynaparrot/plugNmeet-client/commit/9a8190cd425fa0401f8217990bd3199950c5ffc8))
* **layout:** add draggable side panel and webcam docks ([779a56f](https://github.com/mynaparrot/plugNmeet-client/commit/779a56ff482856c12b04b4ea85b2f165d8327fab))
* **layout:** improve docking UX and webcam responsiveness ([a85a22b](https://github.com/mynaparrot/plugNmeet-client/commit/a85a22bc1f29c2ee5e42028bdf5b4b313295cf9a))
* **template:** added ability to add items in the menu list ([57766e4](https://github.com/mynaparrot/plugNmeet-client/commit/57766e4ed0f97dc84d70e01a676b2632036430c2))
* **UI:** added webinar template ([37aaf7c](https://github.com/mynaparrot/plugNmeet-client/commit/37aaf7cc4960b3cbc4fa1aeb6b44fe2f86ddcc61))


### Bug Fixes

* **ci:** recreate beta release so that remain on top ([4ed69d4](https://github.com/mynaparrot/plugNmeet-client/commit/4ed69d4da7fedc792488d6b347e8c4d6ea86ed1f))
* migrate font based icons to SVG ([4683f66](https://github.com/mynaparrot/plugNmeet-client/commit/4683f66201ef8f92d82da759e665580cdbcb814e))
* **nats:** prevent cross-room reply-subject injection ([4726b80](https://github.com/mynaparrot/plugNmeet-client/commit/4726b803656b30c30b523a58d33ec6d1c15efd16))
* non-room screens ignored Redux ([cb79554](https://github.com/mynaparrot/plugNmeet-client/commit/cb79554378d8fcb82bfe76ead5fe909456861e41))
* **UI:** improved webcam selector modal UI ([a0dc750](https://github.com/mynaparrot/plugNmeet-client/commit/a0dc7501411f45e791e73041560d2a18a72b70f8))
* **UI:** navigation icon was out of view ([69def24](https://github.com/mynaparrot/plugNmeet-client/commit/69def24dd389d8a78bd163a45b609be0ed5207f3))
* warning by static import templateRegistry from ../registry ([9358592](https://github.com/mynaparrot/plugNmeet-client/commit/9358592a52a7f71e9f4febdaba46e6dea97f9d50))
* **whiteboard:** restore local controls and improve sync fallback ([2db2d38](https://github.com/mynaparrot/plugNmeet-client/commit/2db2d38e4d82e3813f7aa094dbe622a9a79c7e13))

## [2.6.1](https://github.com/mynaparrot/plugNmeet-client/compare/v2.6.0...v2.6.1) (2026-12-26)


### Bug Fixes

* **ai-agent:** keep whiteboard diagrams readable by flipping direction or refusing tiny output ([43a6003](https://github.com/mynaparrot/plugNmeet-client/commit/43a6003a5d4ac1f25e37c2f6e3fc70e95e63af64))
* **ai-agent:** prevent whiteboard overlap, continue on next page when full ([bde1b18](https://github.com/mynaparrot/plugNmeet-client/commit/bde1b187fcd16b0a3c888a0bd5cda82179739e05))
* improve notepad tables and whiteboard collaboration + deps update ([f53d859](https://github.com/mynaparrot/plugNmeet-client/commit/f53d859ace9009f925b5780bc68972cbda23b828))

## [2.6.0](https://github.com/mynaparrot/plugNmeet-client/compare/v2.5.5...v2.6.0) (2026-12-21)


### Features

* 1-on-1 AI agent ([#1179](https://github.com/mynaparrot/plugNmeet-client/issues/1179)) ([b195bb5](https://github.com/mynaparrot/plugNmeet-client/commit/b195bb5344659b20cc812a77cab18c0ff9e045c9))
* **AI Agent:** added new `whiteboard_draw_chart` tool ([3f5d181](https://github.com/mynaparrot/plugNmeet-client/commit/3f5d181727cdb41915777ce3edf9b36635be2c1a))
* **AI Agent:** added new `whiteboard_draw_graph` tool ([a54b584](https://github.com/mynaparrot/plugNmeet-client/commit/a54b584b5524fa66280fa0dbb709dacf67fff471))
* **ai-agent:** improve whiteboard editing and turn handling ([66a83c5](https://github.com/mynaparrot/plugNmeet-client/commit/66a83c5be1f54f7508be83e2c76fc6da21d38e84))
* **ai-agent:** in notepad added cue animation after new contents adding ([df07405](https://github.com/mynaparrot/plugNmeet-client/commit/df07405ca4816b8cd5a8d2538e8f0601e74baccc))
* **countdown-timer:** host-controlled meeting countdown timer ([#1152](https://github.com/mynaparrot/plugNmeet-client/issues/1152)) ([0be5ba5](https://github.com/mynaparrot/plugNmeet-client/commit/0be5ba56f9bb76157fe38b9a714df6a496cc656a))
* export whiteboard/notepad enhancement ([#1182](https://github.com/mynaparrot/plugNmeet-client/issues/1182)) ([13cd1b8](https://github.com/mynaparrot/plugNmeet-client/commit/13cd1b8353e03cba2a133f061fb01fb4e7a7a683))
* **pip:** Add activity indicators to chat PiP ([89ab4f2](https://github.com/mynaparrot/plugNmeet-client/commit/89ab4f27dc157fafc2d33e358a55107824d8dad4))
* **pip:** Add activity indicators to webcam PiP ([c583313](https://github.com/mynaparrot/plugNmeet-client/commit/c58331367ec2bbfe7e357d8a6a5c9c0bcd376ab6))
* **pip:** added simple switcher between webcam and chat ([12a19bb](https://github.com/mynaparrot/plugNmeet-client/commit/12a19bbfcf6ce56b5300533fd2117441e0a5af31))
* **pip:** added single user talking indicator ([eaf8936](https://github.com/mynaparrot/plugNmeet-client/commit/eaf893651fd722c362974d0a2dd983b08744a706))
* **polls:** add text-answer polls UI, AI answer review, chat cards, and TXT export ([#1154](https://github.com/mynaparrot/plugNmeet-client/issues/1154)) ([172100c](https://github.com/mynaparrot/plugNmeet-client/commit/172100c189a4d8a2c297e8bc07a5d069deefb071))
* smoother reconnect UX for short NATS drops ([e43307c](https://github.com/mynaparrot/plugNmeet-client/commit/e43307c8be260aeafb8bf3afcb22e69335477b7e))
* standardize client and integration responses and prevent internal error leaks ([#1160](https://github.com/mynaparrot/plugNmeet-client/issues/1160)) ([ed7e801](https://github.com/mynaparrot/plugNmeet-client/commit/ed7e8016ed472c0e6f862b4882cb7ad802ce6914))
* strip sensitive room metadata for waiting users and defer media init until join ([29115c6](https://github.com/mynaparrot/plugNmeet-client/commit/29115c6ab8505cc1adbc7cd1686ada0eb99ff501))
* **whiteboard:** add snapshot-buffered page transition animation and invalidate stale viewport zoom on resize ([85c94b9](https://github.com/mynaparrot/plugNmeet-client/commit/85c94b90cca6edd3155c9f47671a908e7fd98d7f))


### Bug Fixes

* added `allowMobileScroll` to allow click from mobile ([21fa7ae](https://github.com/mynaparrot/plugNmeet-client/commit/21fa7ae0d4804b2abed4cf247e924620a28607fc))
* added few more error messages ([b694c77](https://github.com/mynaparrot/plugNmeet-client/commit/b694c77761df0f2bae90d87427c57edfd91ae0f0))
* added few translation for pulling ([304ce5c](https://github.com/mynaparrot/plugNmeet-client/commit/304ce5c6842b517400632636cba272191d5d0c5d))
* added few translation for pulling ([f1a6f50](https://github.com/mynaparrot/plugNmeet-client/commit/f1a6f504e46f64ecf789396d69045bf6e7392960))
* added NBSP_ENTITY ([a0332c8](https://github.com/mynaparrot/plugNmeet-client/commit/a0332c8bb74ed5af635a99cbeb7248cf70561c19))
* added test ([fc4e30b](https://github.com/mynaparrot/plugNmeet-client/commit/fc4e30b2bbba631664c40feb7933daba3baa8e2b))
* **ai-agent:** extended notepad capability to support diagram & math in 1-on-1 agentic session ([2738f22](https://github.com/mynaparrot/plugNmeet-client/commit/2738f22b60a7447367e7b4c4d677a695b7487459))
* always share download link not open new tab ([361bd87](https://github.com/mynaparrot/plugNmeet-client/commit/361bd8738d2200d596bcdbb2fa1bbaa4b6516b84))
* css of the button ([b9658ae](https://github.com/mynaparrot/plugNmeet-client/commit/b9658ae13af0246450600854b356fea1de6ad392))
* ensure `isUserGesture` value false when auto-detect deviceId from cache ([23790c7](https://github.com/mynaparrot/plugNmeet-client/commit/23790c7046505e5a0fc715b3f806f13ae7034984))
* **external-media-player:** ensure reliable playback state and time synchronization ([8952d07](https://github.com/mynaparrot/plugNmeet-client/commit/8952d07a4bb3994ae40cf4bb64d2e44b9146c5e9))
* follow `cards_per_row` param specially for sticky note type ([79f4b96](https://github.com/mynaparrot/plugNmeet-client/commit/79f4b96146b097971c3c28bb7d13f5d1f02b758e))
* geometry labels placement ([074c48e](https://github.com/mynaparrot/plugNmeet-client/commit/074c48e1006587763c99ee759fb03f566b85371a))
* harden path validation, nil safety, and input sanitization ([6791dde](https://github.com/mynaparrot/plugNmeet-client/commit/6791dde3ac5da1ddaf4e7e516dd0baeaec1b6e91))
* implemented native Excalidraw pie arcs ([5eb3f38](https://github.com/mynaparrot/plugNmeet-client/commit/5eb3f384d807ccc205974d60653ac53c119bec86))
* improve pre-join media and mobile timer UX ([2676fcc](https://github.com/mynaparrot/plugNmeet-client/commit/2676fcc68ea60a04070d9ae13840cf84e0c1c69d))
* keep room title centered and reset timer draft ([606bc48](https://github.com/mynaparrot/plugNmeet-client/commit/606bc48163ceba52b3590d1c7c3f2799fdb2e70d))
* make poll AI check-in instructions meeting-agnostic ([f1a61ee](https://github.com/mynaparrot/plugNmeet-client/commit/f1a61ee4cf7660856ade475beefad77b128b6955))
* moved agentic under insights router ([2555f11](https://github.com/mynaparrot/plugNmeet-client/commit/2555f117365ce85d675c862b681a3cd3dd8ceab1))
* **nats:** add 3s grace period before pausing media or showing reconnect toast ([f0bdf22](https://github.com/mynaparrot/plugNmeet-client/commit/f0bdf22ed38c203622aa5d409b6efbcb631aa912))
* **nats:** add initial connect retries ([96b75db](https://github.com/mynaparrot/plugNmeet-client/commit/96b75dbc815790e5b2eb16b16d13d0b786b76674))
* **nats:** scope client inboxPrefix and ACL by roomId and userId ([ba3c8eb](https://github.com/mynaparrot/plugNmeet-client/commit/ba3c8eb95b721a54725f5039a5507fcac7f0c374))
* **nats:** set `ignoreClusterUpdates` true to ensure it use supplied servers only ([f11c2c8](https://github.com/mynaparrot/plugNmeet-client/commit/f11c2c8246d49299e7dc16ad7a0a9ca596829538))
* **nats:** two-phase waiting-room permissions and hard-kick of removed users ([#1156](https://github.com/mynaparrot/plugNmeet-client/issues/1156)) ([e010780](https://github.com/mynaparrot/plugNmeet-client/commit/e010780fdf77120cebe0d14601362aa7a275c089))
* new Crowdin updates ([#1167](https://github.com/mynaparrot/plugNmeet-client/issues/1167)) ([ca4917b](https://github.com/mynaparrot/plugNmeet-client/commit/ca4917b8aeaf1c9616e339e93aecff3cb0985651))
* **notepad:** improved PDF/DOCX exports ([ac91fc6](https://github.com/mynaparrot/plugNmeet-client/commit/ac91fc66ed7ca0ee2ba14bc3eceddf7965c81fbf))
* **notepad:** newline and HTML fix ([7b4552e](https://github.com/mynaparrot/plugNmeet-client/commit/7b4552eaedd5787d9b3dc2a5696236c6bd5e697e))
* page changes was losing orientation ([40cde10](https://github.com/mynaparrot/plugNmeet-client/commit/40cde10b41b94750c6d554c00ebc5cc1deff21b1))
* **perf:** split the whiteboard controller, share sync code, sync with peers one at a time ([#1161](https://github.com/mynaparrot/plugNmeet-client/issues/1161)) ([7c1e14a](https://github.com/mynaparrot/plugNmeet-client/commit/7c1e14ad5d3c4e5b197e33e04d54c081589d1b48))
* **pip:** added `preferInitialWindowPlacement: true` to the Document PiP open request so the browser uses the configured initial size when reopening ([0187ef6](https://github.com/mynaparrot/plugNmeet-client/commit/0187ef6f36545720522f106ba80942d5bd2b14b6))
* remove initial empty block ([9a66f2b](https://github.com/mynaparrot/plugNmeet-client/commit/9a66f2b99e4cf7bf0b3c11378bd6b961386ac654))
* removed unnecessary fields ([20b6741](https://github.com/mynaparrot/plugNmeet-client/commit/20b6741b25a982d55aa663464a7719eaa42ed17f))
* replaced with `screenWidth` ([7f700d2](https://github.com/mynaparrot/plugNmeet-client/commit/7f700d20650ec0e3798ab73ed3c01b38ba5e9d99))
* set `DISCONNECT_GRACE_PERIOD` to 5s matching with backend. ([cf77f91](https://github.com/mynaparrot/plugNmeet-client/commit/cf77f918fde08b85b06c4b974a50eee1cdfd3630))
* share download link of exported file same as whiteboard ([e8d4bf6](https://github.com/mynaparrot/plugNmeet-client/commit/e8d4bf648486539f97a2937e232a2bdc08a86bdd))
* Speech to text/translation wasn't configure correctly ([7094709](https://github.com/mynaparrot/plugNmeet-client/commit/7094709bea7a0cd1792727db7247346ae8f08eb1))
* stale state after reconnects and prevent white-screen crashes ([7800980](https://github.com/mynaparrot/plugNmeet-client/commit/7800980cf8c8dc0b03a93b8c33bb209b0b763759))
* **ui:** add missing dark mode variants ([3c8997a](https://github.com/mynaparrot/plugNmeet-client/commit/3c8997a7cfa4681761bcc8ea39416dec0f0085c4))
* **ui:** add missing dark mode variants ([64d2194](https://github.com/mynaparrot/plugNmeet-client/commit/64d2194bd61e43688c9abd4ffc3bbe019660618e))
* **UI:** cursor pointer for `notepad-toolbar-bar` ([c80acd6](https://github.com/mynaparrot/plugNmeet-client/commit/c80acd6a7a32f5b8883a558ee6a4779ba60d0dbe))
* **ui:** draw checkbox check mark as SVG mask ([f349374](https://github.com/mynaparrot/plugNmeet-client/commit/f3493742e1ddb3e780bf10144d5ba1f0c2dda745))
* **ui:** draw checkbox check mark as SVG mask ([b9ab75f](https://github.com/mynaparrot/plugNmeet-client/commit/b9ab75fd7b7e6ac35cba130f64cf0ef9350028c3))
* **UI:** remove extra space in whiteboard while accessing from mobile ([e9607c0](https://github.com/mynaparrot/plugNmeet-client/commit/e9607c068b0b45580e891653d275788c1f78d1a3))
* **whiteboard:** disable undo office file image ([f1d3bee](https://github.com/mynaparrot/plugNmeet-client/commit/f1d3bee1e3e52fb84d1da6f5fce74678c7c2269a))
* **whiteboard:** render page navigation button on top right side in mobile ([707e00e](https://github.com/mynaparrot/plugNmeet-client/commit/707e00ecc8b915918a57d14572023b4f1a3152cd))
* **whiteboard:** sanitize library before use ([80f1994](https://github.com/mynaparrot/plugNmeet-client/commit/80f1994aeee65923a3dc2aac0f09aa1a468f4c19))

## [2.5.5](https://github.com/mynaparrot/plugNmeet-client/compare/v2.5.4...v2.5.5) (2026-10-30)


### Features

* **whiteboard:** harden sync persistence, recovery, and presenter navigation ([#1150](https://github.com/mynaparrot/plugNmeet-client/issues/1150)) ([7bd18ce](https://github.com/mynaparrot/plugNmeet-client/commit/7bd18ce261a9d272ec3be34e2c6c5527cb11c9f4))
* **whiteboard:** restore last viewpoint and fallback `ScrollToBoundary` ([72e2fb0](https://github.com/mynaparrot/plugNmeet-client/commit/72e2fb0333e8925bee0ffdbad039edc2cad4d81a))


### Bug Fixes

* `exportScene` replaces the removed `exportToCanvas` in latest version ([1bc6c4d](https://github.com/mynaparrot/plugNmeet-client/commit/1bc6c4d8aca9a35afffe6d03697a309d9df50baa))
* **audio:** by default enable Noise suppression ([11156b6](https://github.com/mynaparrot/plugNmeet-client/commit/11156b69ed92aba20912fcb6c5c77b0d15510968))
* **audio:** if the `sampleRate` isn't supported then fallback to default `GTCRN` sample rate `16 kHz` ([aaa3413](https://github.com/mynaparrot/plugNmeet-client/commit/aaa341328f58fa2b4c75e584a128c84400665663))
* **breakout-room:** attribute breakout-room usage costs to the parent room ([#1144](https://github.com/mynaparrot/plugNmeet-client/issues/1144)) ([7f2a587](https://github.com/mynaparrot/plugNmeet-client/commit/7f2a58757939e266985f92c0f9f4d42433d1c952))
* bump proto ([ccefb00](https://github.com/mynaparrot/plugNmeet-client/commit/ccefb004777728a39729acca2d5ec2bbccd1d8c2))
* **ci:** add unit test ([dd17814](https://github.com/mynaparrot/plugNmeet-client/commit/dd17814a26c278b98d08f482210c50cb6be7d3cd))
* **ci:** merged into 1 and cleanup ([4c997de](https://github.com/mynaparrot/plugNmeet-client/commit/4c997de0f15100dddf7c1beb63418650afba8c71))
* correct order of export ([04fccfa](https://github.com/mynaparrot/plugNmeet-client/commit/04fccfadffc43cb75a525c77a4d70369e2d3f9dd))
* default noiseSuppression is true now + update tests ([bb13704](https://github.com/mynaparrot/plugNmeet-client/commit/bb13704c78d787f3915cb8a78a165deb3c5e289f))
* **feat:** add option to open chat in PiP as well ([192b9b6](https://github.com/mynaparrot/plugNmeet-client/commit/192b9b6880dfbe3edd1747e517c31093c96d03cc))
* **feat:** added new menu to export live session data ([#1149](https://github.com/mynaparrot/plugNmeet-client/issues/1149)) ([ba31181](https://github.com/mynaparrot/plugNmeet-client/commit/ba31181621ae467d03f2fd56978e4236f2276158))
* **feat:** added simple random participant picker ([5d0cf50](https://github.com/mynaparrot/plugNmeet-client/commit/5d0cf50e530a72bd983893c8f8956e0b69736dc0))
* lazy-load heavy features to shrink first-load bundle ([#1145](https://github.com/mynaparrot/plugNmeet-client/issues/1145)) ([cf9633d](https://github.com/mynaparrot/plugNmeet-client/commit/cf9633d1a951d3604c0d6e62cb3b1054c6e5692e))
* new Crowdin updates ([#1140](https://github.com/mynaparrot/plugNmeet-client/issues/1140)) ([699b429](https://github.com/mynaparrot/plugNmeet-client/commit/699b4294b7db2fbaca0fc481ea791a57b262edcb))
* **poll:** refactor poll storage and make concurrent voting atomic ([#1143](https://github.com/mynaparrot/plugNmeet-client/issues/1143)) ([cf1ae53](https://github.com/mynaparrot/plugNmeet-client/commit/cf1ae538c0420c095ffcacbfd62f5ce83749d8dd))
* **poll:** use `30s` pollingInterval to fetch result ([372d3db](https://github.com/mynaparrot/plugNmeet-client/commit/372d3db80c650b67da78c3420b7e72244736d30c))
* reaction icon color display as active upon clicking ([417f4a8](https://github.com/mynaparrot/plugNmeet-client/commit/417f4a86acad13be8fcc2af172d1ce85cfffa299))
* remove our manualChunks and let `rolldown` to take care chunks ([2bec501](https://github.com/mynaparrot/plugNmeet-client/commit/2bec50132d6d50054739480aa26a528278a81462))
* **shared notepad:** added top static toolbar instated of floating ([f4e7793](https://github.com/mynaparrot/plugNmeet-client/commit/f4e779306e5ecc7b6bf4fc25ae61776f4cbf2ce1))
* **UI:** removed `framer-motion` + UI update ([36eace8](https://github.com/mynaparrot/plugNmeet-client/commit/36eace8f7f0f9a1ca0ed0406ef97d52e6e114a12))
* use `L1T3` for `VP9` to enable `rid-based` simulcast ([c37644b](https://github.com/mynaparrot/plugNmeet-client/commit/c37644bccccf7149de44c86fa3c3c2bdee9ee573))
* **video:** on phones and tablets now default codec is `h264` where h264 is usually hardware-accelerated ([eac7b17](https://github.com/mynaparrot/plugNmeet-client/commit/eac7b17865850dce56ac715e652ac20c145ffcc4))
* **whiteboard:** every SCENE_UPDATE should check fileId + page number to ensure proper sync ([ef62dac](https://github.com/mynaparrot/plugNmeet-client/commit/ef62dac77791738ed0a4712e3e54ab6cc7c655ca))
* **whiteboard:** persist and restore last usage tool ([6cd2cf8](https://github.com/mynaparrot/plugNmeet-client/commit/6cd2cf8f1daddbc502c55af25af1b9fb86c89709))
* **whiteboard:** remove prefix as we're already in whiteboard store ([897e4cc](https://github.com/mynaparrot/plugNmeet-client/commit/897e4cc35defacba205eb22433b7cec0e1094132))
* **whiteboard:** replace sessionStorage with IDB ([d381696](https://github.com/mynaparrot/plugNmeet-client/commit/d381696293d123501614316a36313c61ef5b7e24))


### Performance Improvements

* **whiteboard:** pre-decode page images and prime Excalidraw image cache ([9f21e7d](https://github.com/mynaparrot/plugNmeet-client/commit/9f21e7d5af1b4e8daf8215e519802369139ab275))

## [2.5.4](https://github.com/mynaparrot/plugNmeet-client/compare/v2.5.3...v2.5.4) (2026-10-16)


### Bug Fixes

* attribute connection quality evidence correctly in single-PC sessions ([2508a7e](https://github.com/mynaparrot/plugNmeet-client/commit/2508a7ed8ee9d9f5f8e203646ab759ce879576fc))
* auto select real mic by default ([9d9db3b](https://github.com/mynaparrot/plugNmeet-client/commit/9d9db3b631db2b4b727a455a2e3c32fec1c5fd40))
* **feat:** added new experimental `Noise suppression` feature using GTCRN ([#1136](https://github.com/mynaparrot/plugNmeet-client/issues/1136)) ([1c38333](https://github.com/mynaparrot/plugNmeet-client/commit/1c383339bf3a459c2661e0c0cc711cf5f6de535e))
* improve audio-first adaptation with reliable connection measurements and quality reduction before video pauses ([#1134](https://github.com/mynaparrot/plugNmeet-client/issues/1134)) ([d6a16bd](https://github.com/mynaparrot/plugNmeet-client/commit/d6a16bd1d244ae4bd2077585fb1b3c3263e33817))
* improve connection quality measurement ([29616eb](https://github.com/mynaparrot/plugNmeet-client/commit/29616eb533145c1f4b7193d3dbeb81c1043a310d))
* new Crowdin updates ([#1133](https://github.com/mynaparrot/plugNmeet-client/issues/1133)) ([2b0681e](https://github.com/mynaparrot/plugNmeet-client/commit/2b0681eb621035295f7ee1d35f58a7851e7be6b9))
* reduce false-positive connection quality degradation reports ([#1135](https://github.com/mynaparrot/plugNmeet-client/issues/1135)) ([6b84d18](https://github.com/mynaparrot/plugNmeet-client/commit/6b84d18662f06064d1e2e240dafab0104fdf629a))
* **rtmp:** include auto-close-chat options in startBroadcasting deps ([bc95294](https://github.com/mynaparrot/plugNmeet-client/commit/bc952941201a8635929517ba148fb5aa76ec49b0))
* self cam floating view same as PC ([09355a5](https://github.com/mynaparrot/plugNmeet-client/commit/09355a5db4a2b2473078eb41639740dfc1bdeb5b))
* selfViewFloating only enable when actually local webcam shared ([190f824](https://github.com/mynaparrot/plugNmeet-client/commit/190f824925f602a6222a61921c5402972635454e))
* **turn:** fallback now requires meaningful, measured evidence that the current connection is struggling, rather than simply waiting for a timer ([5444303](https://github.com/mynaparrot/plugNmeet-client/commit/54443034d69b9f40851088f866ece18a628f6f28))
* **turn:** migrate to class based implementation ([e14b3ac](https://github.com/mynaparrot/plugNmeet-client/commit/e14b3ac962e3cd60a15704b4de8a53a8c241f692))
* **UI:** added option to select media quality during sharing ([dcd8c20](https://github.com/mynaparrot/plugNmeet-client/commit/dcd8c20fec803afb6d92104ce4a6ff9e35d6759e))
* **UI:** updated few design ([b1bc78b](https://github.com/mynaparrot/plugNmeet-client/commit/b1bc78bb4f7271342c25797d84d153a62c90a68e))
* use `useSyncExternalStore` for better retrieving the changes ([c76e8fc](https://github.com/mynaparrot/plugNmeet-client/commit/c76e8fc9001c7e5ba6c41f4947d04b0d2cf93997))
* **UX:** for wider screen display raised hand as seperate icon ([d6841c1](https://github.com/mynaparrot/plugNmeet-client/commit/d6841c1c9df5d333dae000ebb9db1ca1a2ebb99e))

## [2.5.3](https://github.com/mynaparrot/plugNmeet-client/compare/v2.5.2...v2.5.3) (2026-10-06)


### Bug Fixes

* conflict with mobile visibility ([dbb05ea](https://github.com/mynaparrot/plugNmeet-client/commit/dbb05ead0db3381b49978dfcd7f715919bd27c94))
* **critical:** we should add remote users only after establishing media connection to prevent race condition ([54a0300](https://github.com/mynaparrot/plugNmeet-client/commit/54a030066da672bdd98f742e674a001b3509e0f2))
* disable camera wasn't displaying other icons ([cda520e](https://github.com/mynaparrot/plugNmeet-client/commit/cda520e6c39c26ac1dc091116e8654199cb91624))
* in end meeting modal added option with clear message ([11e85ab](https://github.com/mynaparrot/plugNmeet-client/commit/11e85ab562a1209ddd5e72dd09fd57300f3c7d5f))
* new Crowdin updates ([#1126](https://github.com/mynaparrot/plugNmeet-client/issues/1126)) ([f513863](https://github.com/mynaparrot/plugNmeet-client/commit/f5138634b576ecae3b97b8608b12443a52785d5c))
* pin camera wasn't rendering properly ([#1127](https://github.com/mynaparrot/plugNmeet-client/issues/1127)) ([24fa222](https://github.com/mynaparrot/plugNmeet-client/commit/24fa2221ad264aa715192eff295acb82d8c59cfb))
* reaction icon wasn't matching with its neighbor icons ([649938e](https://github.com/mynaparrot/plugNmeet-client/commit/649938e4eb2bba56c503bcd265a2aea29d57f69e))
* remove `throttle` as unnecessary ([38d0cd1](https://github.com/mynaparrot/plugNmeet-client/commit/38d0cd1009c284fba1512116bad1094eee03f42c))
* **tool:** migrate Prettier to Oxfmt ([b95fa76](https://github.com/mynaparrot/plugNmeet-client/commit/b95fa7687d0efc151dbaf6ac5911e6c5d0f7f0ce))
* **tool:** updated `oxlint` rules ([85b9ec8](https://github.com/mynaparrot/plugNmeet-client/commit/85b9ec85b43fd195a32e28e7c289d88d24b3b20f))
* **tool:** upgrade `typescript` to `7.0.2` + `oxlint` to `1.86.0` ([ed9d5a9](https://github.com/mynaparrot/plugNmeet-client/commit/ed9d5a997a2d593d61fd6c530509899c02623b4b))
* **UI:** added label of who is sharing screen ([4eff87c](https://github.com/mynaparrot/plugNmeet-client/commit/4eff87c980bfbcbdd4936aefa885ae3a90c9991a))
* **UI:** better design for system messages ([487c65f](https://github.com/mynaparrot/plugNmeet-client/commit/487c65ff09d324635c86d2e829bc7d1417878d13))
* **UI:** poll and icon style + language drop down problem ([0c8183f](https://github.com/mynaparrot/plugNmeet-client/commit/0c8183f6550d7e3b4aca76164d97c293148b6eea))
* **UI:** use `rounded-e-md` for end round only ([fb7d436](https://github.com/mynaparrot/plugNmeet-client/commit/fb7d4364963c96d67bff89e1d17e4e3115379591))
* use `exportToCanvas` to avoid unnecessary render PNG + bug fix during export latest data wasn't available ([5bbeae5](https://github.com/mynaparrot/plugNmeet-client/commit/5bbeae5897002bc8624b73fa64d9c9958239847e))
* when too many messages arrive switching tab was delaying ([f5c7f44](https://github.com/mynaparrot/plugNmeet-client/commit/f5c7f44a2bfcb4bf026242704833604a33b2f3f3))
* **whiteboard:** presenter can drag-and-drop office file directly to canvas ([b6c7c9c](https://github.com/mynaparrot/plugNmeet-client/commit/b6c7c9cf9a991d400fd539ee4ef4d27899d57d9f))
* **whiteboard:** save both in remote + local before page change ([0670195](https://github.com/mynaparrot/plugNmeet-client/commit/067019504b0b59d325babf7d260c03904192d7b1))

## [2.5.2](https://github.com/mynaparrot/plugNmeet-client/compare/v2.5.1...v2.5.2) (2026-09-23)


### Bug Fixes

* broadcast online/offline events to everyone as single event ([6a5821c](https://github.com/mynaparrot/plugNmeet-client/commit/6a5821c5dbda96abbd46c905381c09d41c20f56c))
* fan-out notification to everyone no need private ([28baa3b](https://github.com/mynaparrot/plugNmeet-client/commit/28baa3bc0c93f0fb3ab950f200a36551c5fca6a1))
* load max 100 messages + load more button added ([6d39b44](https://github.com/mynaparrot/plugNmeet-client/commit/6d39b44d7145a7d0addbd3a481a52433caeae00b))
* long labels should be left-aligned ([f839c8a](https://github.com/mynaparrot/plugNmeet-client/commit/f839c8aa7e311c8efd3b25b0b5b9e5d508346f47))
* new submit event handler added ([d95290d](https://github.com/mynaparrot/plugNmeet-client/commit/d95290d634dd4d8c9d2ee668da00a2387f9202d8))
* send users' list more efficiently ([c8b39f6](https://github.com/mynaparrot/plugNmeet-client/commit/c8b39f6e90d9b709777e0ff71f5f6239c3cdbf8d))
* **whiteboard:** keep totalPages in sync for non-uploader presenters ([ab6e33d](https://github.com/mynaparrot/plugNmeet-client/commit/ab6e33dda2b264b059846e5a820eddc972c141ca))
* **whiteboard:** keep totalPages in sync for non-uploader presenters ([#1122](https://github.com/mynaparrot/plugNmeet-client/issues/1122)) ([1a2a34c](https://github.com/mynaparrot/plugNmeet-client/commit/1a2a34ca5f090c4f52dba48473a72b4c15e35de0))

## [2.5.1](https://github.com/mynaparrot/plugNmeet-client/compare/v2.5.0...v2.5.1) (2026-09-17)


### Bug Fixes

* centralized all dimensions ([c91a327](https://github.com/mynaparrot/plugNmeet-client/commit/c91a32718ec875ca3510a3b20ddab2a0b42bbc79))
* **chat:** added option to edit/delete/reply chat messages ([141e3ff](https://github.com/mynaparrot/plugNmeet-client/commit/141e3ff6a8d951a95c15ae6f3629a897017de32b))
* don't clean IDB when switching from main room to breakout room ([abbf6e5](https://github.com/mynaparrot/plugNmeet-client/commit/abbf6e5aa6cd8e6e638993248ef26f7428ba9b46))
* don't depend on mic ([86cb737](https://github.com/mynaparrot/plugNmeet-client/commit/86cb737bcc4c4773d142481ebfc1307fa4d250eb))
* implemented our own `AdaptiveMediaController` ([327c628](https://github.com/mynaparrot/plugNmeet-client/commit/327c628f4d84d44c9603df629b308988818c9708))
* new Crowdin updates ([#1114](https://github.com/mynaparrot/plugNmeet-client/issues/1114)) ([aed4683](https://github.com/mynaparrot/plugNmeet-client/commit/aed46831a78336c6df52b0cada6587ef930fdb3e))
* **side-panel:** added ability to resize side panel ([2aada53](https://github.com/mynaparrot/plugNmeet-client/commit/2aada539b6bb2a08f42b533c6efabb278b94a59e))
* sorted real webcam devices first ([c119325](https://github.com/mynaparrot/plugNmeet-client/commit/c11932504b137e6f86cefc459ecf33fd9ec912e5))
* **UI:** added mic tester + UI improvement ([d506e6d](https://github.com/mynaparrot/plugNmeet-client/commit/d506e6dcad3c90f40a4bb33708c7c95a5c9a2ec5))
* **UI:** desensitized the meter: higher noise floor, higher reference level ([90c5fff](https://github.com/mynaparrot/plugNmeet-client/commit/90c5fff7830851210d3ead0c4137d7a26f024f8c))

## [2.5.0](https://github.com/mynaparrot/plugNmeet-client/compare/v2.4.0...v2.5.0) (2026-09-09)


### Features

* `CRDT` implementation for whiteboard using `yjs` same as shared notepad ([#1100](https://github.com/mynaparrot/plugNmeet-client/issues/1100)) ([d97d8af](https://github.com/mynaparrot/plugNmeet-client/commit/d97d8afdc65676acca496131df899040ce0f8bb3))
* add server-first session data store for whiteboard and notepad sync ([#1106](https://github.com/mynaparrot/plugNmeet-client/issues/1106)) ([b9d20c7](https://github.com/mynaparrot/plugNmeet-client/commit/b9d20c7130c27ccbf9f84b1686899dce540bbf91))
* **breakout-room:** completly redesigned breakout room's architecture ([#1109](https://github.com/mynaparrot/plugNmeet-client/issues/1109)) ([b505d81](https://github.com/mynaparrot/plugNmeet-client/commit/b505d817ff148fca422d48c3a94f9e2524469096))
* **polls:** redesigned + AI integration ([#1113](https://github.com/mynaparrot/plugNmeet-client/issues/1113)) ([66264e0](https://github.com/mynaparrot/plugNmeet-client/commit/66264e01c8435f0c88c4e0cdae015d1393380c4b))
* **refactor:** renamed to `Shared Notepad` ([d2b986b](https://github.com/mynaparrot/plugNmeet-client/commit/d2b986ba38a05d2060745d8a3bb08a3bf4403a2f))
* replaced `Etherpad` with `BlockNote` + `AI` ([#1095](https://github.com/mynaparrot/plugNmeet-client/issues/1095)) ([d8854cb](https://github.com/mynaparrot/plugNmeet-client/commit/d8854cbd786aacc5c34e29b238a38e2777708943))
* **whiteboard:** add `AI Text-to-Diagram` support to the whiteboard ([ac765b3](https://github.com/mynaparrot/plugNmeet-client/commit/ac765b352e227f319a8c89e1ebb5901770e6be05))
* **whiteboard:** use `yjs Awareness` for `POINTER_UPDATE` ([353b482](https://github.com/mynaparrot/plugNmeet-client/commit/353b482e717683e0d952b114dcdd603df9fc3c90))


### Bug Fixes

* added `AI` icon in the context menu ([6107445](https://github.com/mynaparrot/plugNmeet-client/commit/61074459f3eccf8bb2de76b18eda48d529822ed3))
* added `WHIP` support for live broadcasting ([84d26be](https://github.com/mynaparrot/plugNmeet-client/commit/84d26be9fdd08e1436764f2b786f8d7f7517d743))
* adjust avatar size based on camera til size ([6f48edc](https://github.com/mynaparrot/plugNmeet-client/commit/6f48edc40dd4f2fa60fb16134139ce931139f68e))
* adjust outside color with inside in dark mode ([3590670](https://github.com/mynaparrot/plugNmeet-client/commit/3590670f225e1b1275dcb5101f599a516aff7d59))
* after initializing text area became invisible ([3a5be58](https://github.com/mynaparrot/plugNmeet-client/commit/3a5be58e15b3c4e9718418cfd9674d665de1b142))
* **breakout-room:** ensure we've disconnected from current room before transferring ([4bc59f1](https://github.com/mynaparrot/plugNmeet-client/commit/4bc59f142777dbb28912cfc41612cd722a6111b9))
* bump proto ([973f33a](https://github.com/mynaparrot/plugNmeet-client/commit/973f33a6cb154bba1853c55238f510167077993c))
* clean up all unused CSS ([eae75f4](https://github.com/mynaparrot/plugNmeet-client/commit/eae75f45844ff421ef380139afa9012458dff649))
* close btn was not working in mobile ([4cebbb3](https://github.com/mynaparrot/plugNmeet-client/commit/4cebbb3284876dbfac2783a3fdba12c78a72c4fd))
* corrected order of options ([a02ae02](https://github.com/mynaparrot/plugNmeet-client/commit/a02ae02d1b513f8b352be3b4e17b5c2477f32aa5))
* display video tracks properly when bandwidth savings enabled to avoid UI glitch ([5b142ce](https://github.com/mynaparrot/plugNmeet-client/commit/5b142ce0f5af36eea9cd644a63516ddf6bd839ca))
* ensure device was released properly ([02678d6](https://github.com/mynaparrot/plugNmeet-client/commit/02678d6f31d4d66db8e984c71b833e0ade8fa0e7))
* ensure we've correct sequence e.g. canonical fetch → one retry if no response → then the diff fetch ([bbe6f61](https://github.com/mynaparrot/plugNmeet-client/commit/bbe6f618263c04cc46c386e08f799c73026d671a))
* if no presenter online then initial sync can be done with redis ([9e154eb](https://github.com/mynaparrot/plugNmeet-client/commit/9e154ebeace99566fcf247c254dc60ab6ce00285))
* invalid image type checking + Rules update ([3e249e7](https://github.com/mynaparrot/plugNmeet-client/commit/3e249e7faf4ccb92f58a920a2b6242f8986798c4))
* later joined user's whiteboard wasn't sync ([d9c10ea](https://github.com/mynaparrot/plugNmeet-client/commit/d9c10ea0a8c063f9b0ff019f7d06f661f84b5735))
* make visible close button in mobile ([9079506](https://github.com/mynaparrot/plugNmeet-client/commit/9079506dab084db1994e331d98653ae229d3504c))
* move icons to adjust with mobile view ([b243c71](https://github.com/mynaparrot/plugNmeet-client/commit/b243c715803436d7a80e7d485fc0f984c5797cbc))
* new Crowdin updates ([#1101](https://github.com/mynaparrot/plugNmeet-client/issues/1101)) ([9af608c](https://github.com/mynaparrot/plugNmeet-client/commit/9af608c102eb8d1326306559c100b72219b5ce7a))
* new Crowdin updates ([#1110](https://github.com/mynaparrot/plugNmeet-client/issues/1110)) ([0b443c5](https://github.com/mynaparrot/plugNmeet-client/commit/0b443c5c8837999ecd2bec0ab556a9b000fe8e13))
* **optimize session-data sync:** send/store gzip'd checkpoint + rolling diff instead of full state ([3779820](https://github.com/mynaparrot/plugNmeet-client/commit/3779820f42e67125b38198e267fc4ed0c49a0515))
* private whiteboard message wasn't sending privately ([9794df0](https://github.com/mynaparrot/plugNmeet-client/commit/9794df085c59e473f07bc045ccc366e841e6299b))
* remove unnecessary package ([f3ee990](https://github.com/mynaparrot/plugNmeet-client/commit/f3ee99021f8a145a3833fcbad828e29d992c512e))
* removed notepad id based logic as we'll have only 1 notepad in the session ([5d0b4bf](https://github.com/mynaparrot/plugNmeet-client/commit/5d0b4bf2d8dc7471f17f9ef1828d16a04a9ca126))
* reuse our own idb ([a44243f](https://github.com/mynaparrot/plugNmeet-client/commit/a44243f3939b2949ddc9691a670c92da36085f71))
* send sync request to max 3 users ([de1ea4c](https://github.com/mynaparrot/plugNmeet-client/commit/de1ea4c1f91fe2c033e43ac334d5c0ede591e315))
* store AI chat messages in IDB ([ca9ea5e](https://github.com/mynaparrot/plugNmeet-client/commit/ca9ea5e926a9e9e33c30eac526b22c217d047831))
* sync + color bugs ([25e1a4b](https://github.com/mynaparrot/plugNmeet-client/commit/25e1a4b51ef7d5a21244194305026d99e4a59988))
* **UI:** improved AI assistant chat interface ([17c36e1](https://github.com/mynaparrot/plugNmeet-client/commit/17c36e1a88f815986036f68b8a7795d9968495e9))
* update AI UI ([ecdd26d](https://github.com/mynaparrot/plugNmeet-client/commit/ecdd26d11a9d222f3c6afeff33dcd481e1dd407f))
* updated prompt rules ([33e5727](https://github.com/mynaparrot/plugNmeet-client/commit/33e5727e16fe8d7677ca1350a06547f3deebf098))
* use gzip to save bandwidth ([9f47c12](https://github.com/mynaparrot/plugNmeet-client/commit/9f47c1247163700f81b20f856ead49f3c755c0f2))
* use same sequential request for notepad as well ([0f54464](https://github.com/mynaparrot/plugNmeet-client/commit/0f54464911647e801f73c460462117dc622bf306))
* visibility access for readonly user ([33da65a](https://github.com/mynaparrot/plugNmeet-client/commit/33da65a98e351982b1965732ca208faa01d48676))
* we should use `sessionStorage` instated of `localStorage` ([77a6913](https://github.com/mynaparrot/plugNmeet-client/commit/77a69136dd23e59135afb852578f66efc9580e83))
* when disable webcam should show all other info ([4fedc39](https://github.com/mynaparrot/plugNmeet-client/commit/4fedc397ed2693a34d6a08915f8030081a710940))
* **whiteboard:** change the order of version calculation ([c5ceedb](https://github.com/mynaparrot/plugNmeet-client/commit/c5ceedbd99f6f16d84770f6283df3cd4dc7c7e68))
* **whiteboard:** restore last page when switching between files ([90b9b33](https://github.com/mynaparrot/plugNmeet-client/commit/90b9b336c6327d1b20a5daed81cd4660f8501b39))

## [2.4.0](https://github.com/mynaparrot/plugNmeet-client/compare/v2.3.0...v2.4.0) (2026-08-11)


### Features

* added option to share original uploaded whiteboard file ([04203cd](https://github.com/mynaparrot/plugNmeet-client/commit/04203cddcf24402c0cf9fe358365f36a4be3878d))
* hybrid integration (nativeBridge) ([#1077](https://github.com/mynaparrot/plugNmeet-client/issues/1077)) ([dac4d12](https://github.com/mynaparrot/plugNmeet-client/commit/dac4d128f7466c09f7508694b09e535f70466000))


### Bug Fixes

* `useHybridLockForwarder` should initialize in footer ([3d41a34](https://github.com/mynaparrot/plugNmeet-client/commit/3d41a34f14071e6240158dddeaed6532e47159e8))
* accessibility issue ([06e5e0b](https://github.com/mynaparrot/plugNmeet-client/commit/06e5e0b211ee045375430445f20c35035dfbe861))
* active speaker indicator some went behind camera til ([7db2fd2](https://github.com/mynaparrot/plugNmeet-client/commit/7db2fd2a3322fef8fa978ece95c806e4761057dc))
* added error handling by `try ..catch` ([ee6ad72](https://github.com/mynaparrot/plugNmeet-client/commit/ee6ad721aaccc5932587eee821bb64bbaad6ee15))
* added missing translation ([ec220f2](https://github.com/mynaparrot/plugNmeet-client/commit/ec220f28866c2d29957dcea7d52fa23785d057cb))
* bug fixes and improvement ([eb9d061](https://github.com/mynaparrot/plugNmeet-client/commit/eb9d061067219a9fffa814eb57fc4d9269ce08f2))
* bump deps ([de11977](https://github.com/mynaparrot/plugNmeet-client/commit/de11977a242c46131fb6dda0d29091dbab0c2ef3))
* don't show error notification if metadata updated already ([02e4170](https://github.com/mynaparrot/plugNmeet-client/commit/02e4170253887dcec27b5b2253ecc2da51e574c6))
* dynamically calculated A4 page orientation e.g. landscape or  portrait based on converted image file ([f5ef045](https://github.com/mynaparrot/plugNmeet-client/commit/f5ef045310d868c2ba99da8c50aae3c8ec91cd7b))
* exact per-page size from meta (not just two A4 profiles) ([cb33fb4](https://github.com/mynaparrot/plugNmeet-client/commit/cb33fb4f24b596456a8fb7f0d185fec31acf269a))
* guards the side-panel close ([96e19c5](https://github.com/mynaparrot/plugNmeet-client/commit/96e19c50e569d8900ad1a7c07d479fe3936d4489))
* handle error properly in case error happen ([57a6312](https://github.com/mynaparrot/plugNmeet-client/commit/57a631221feb941ad6c96764d29c16e393ba69b4))
* improved appending subtitle text ([091234f](https://github.com/mynaparrot/plugNmeet-client/commit/091234f77062b6b057d50d529ea48cab5cc0933f))
* improvement + cleanup regarding nativeBridge ([03a5989](https://github.com/mynaparrot/plugNmeet-client/commit/03a59890d8abdb16220eeac71ea4ad71f0e15f1e))
* in hybrid mode ensure mic status check from source ([4ff1ce3](https://github.com/mynaparrot/plugNmeet-client/commit/4ff1ce39a410c063be856119d631a92635aa772b))
* initialize `ConnectionQualityMonitor` only when room is fully ready ([bc6b3d1](https://github.com/mynaparrot/plugNmeet-client/commit/bc6b3d17f15a3aa14fa136e721c0a7463dfac489))
* instated of sharing publishing empty track better use mute/unmute feature ([f068245](https://github.com/mynaparrot/plugNmeet-client/commit/f06824501615a48e71032400f3f1d3f66032667e))
* menu wasn't visible in mobile ([859facd](https://github.com/mynaparrot/plugNmeet-client/commit/859facdfe2e3af232ee2158af1a17b0faa610e33))
* moved code into multiple files for clarity ([6703ea7](https://github.com/mynaparrot/plugNmeet-client/commit/6703ea71192528369b0d6f4c9fe8d77d600b8bb7))
* moved to single redux pattern ([ec37bf9](https://github.com/mynaparrot/plugNmeet-client/commit/ec37bf9204ca2c79b97b447dc08a0c48ebca7578))
* new Crowdin updates ([#1083](https://github.com/mynaparrot/plugNmeet-client/issues/1083)) ([9b1d23a](https://github.com/mynaparrot/plugNmeet-client/commit/9b1d23afe765474dc020f0bd98efc93245613058))
* new Crowdin updates ([#1087](https://github.com/mynaparrot/plugNmeet-client/issues/1087)) ([0a1a61c](https://github.com/mynaparrot/plugNmeet-client/commit/0a1a61c53907775901cd89b0e81362ddbd6e3138))
* normalize all subscriber maps to use plugNmeet userId as single canonical key ([997a7c6](https://github.com/mynaparrot/plugNmeet-client/commit/997a7c64356ab439e2299a625de0c879230621b6))
* now default recommended codec is ([e98d23c](https://github.com/mynaparrot/plugNmeet-client/commit/e98d23c65bb0425341d85f7d3225e40df51ec5fa))
* organized code into utils ([f886278](https://github.com/mynaparrot/plugNmeet-client/commit/f88627863154d19dbfd4e10736b0de619eb80019))
* pip became stuck during track mute/unmute ([3f3cb18](https://github.com/mynaparrot/plugNmeet-client/commit/3f3cb18c0600212bf805e499c3b96e23e77decc0))
* prevent to change lock setting for admin ([6aece10](https://github.com/mynaparrot/plugNmeet-client/commit/6aece1028cfb6340cbb32e1ae4efb729806b14ba))
* process messages before displaying ([0342931](https://github.com/mynaparrot/plugNmeet-client/commit/034293126c11600b69cc88c9a83e250399841a93))
* reduce connection quality notification frequency ([ab1e4ea](https://github.com/mynaparrot/plugNmeet-client/commit/ab1e4eaa8439da7d99e6f7e850943cbfb235d1db))
* simplified bridge code ([be5b4a8](https://github.com/mynaparrot/plugNmeet-client/commit/be5b4a8aca53496b73c1a15a9739446e7f57c31b))
* some UI adjustment for small devices ([dac4a2d](https://github.com/mynaparrot/plugNmeet-client/commit/dac4a2daaa7870ed872f7e51a45e8be1d1148834))
* tablet + mobile webcam layout ([#1086](https://github.com/mynaparrot/plugNmeet-client/issues/1086)) ([11af450](https://github.com/mynaparrot/plugNmeet-client/commit/11af450b7427414e657a5f7f75e6b1424d0bb906))
* use A4 as standard frame to calculate others ([de7a331](https://github.com/mynaparrot/plugNmeet-client/commit/de7a331c03b731ec0b73850868f1498b104a6027))
* use default VP8 codec as other codec may create problem in recorder ([1fa6c04](https://github.com/mynaparrot/plugNmeet-client/commit/1fa6c0416fb3c17d25896d4df8f3e3e6abcab9c6))
* use multiple events to get actual situation ([1e281bd](https://github.com/mynaparrot/plugNmeet-client/commit/1e281bde974a444dc98c26f3bb8947d485b96a5c))
* use null checker for `speechSynthesis` ([85114c6](https://github.com/mynaparrot/plugNmeet-client/commit/85114c6622ed929d9824c89520e4342555e14982))
* various `RLT` improvements ([1a59d68](https://github.com/mynaparrot/plugNmeet-client/commit/1a59d68316c1c006c4a891a9ac5f0b134f13786c))
* various issues related with `Accessibility` ([#1085](https://github.com/mynaparrot/plugNmeet-client/issues/1085)) ([0a49071](https://github.com/mynaparrot/plugNmeet-client/commit/0a490713a54c4f658d1374cc602730820dc1b8a6))

## [2.3.0](https://github.com/mynaparrot/plugNmeet-client/compare/v2.2.0...v2.3.0) (2026-07-09)


### Features

* add emoji reaction ([3df011c](https://github.com/mynaparrot/plugNmeet-client/commit/3df011cf8eb7ec0d94a88f65ad85a8fa87cd09dd))
* add emoji reaction ([9d25ba2](https://github.com/mynaparrot/plugNmeet-client/commit/9d25ba2bc9e963adb82d88d2f6c7774cc891be13))
* added config option to allow to set `max_num_display_webcams` ([99105d5](https://github.com/mynaparrot/plugNmeet-client/commit/99105d5f81478f8e5ab26e23e1a8acb4f8916560))
* added connection indicator + improved connection quality checker ([85ff4b3](https://github.com/mynaparrot/plugNmeet-client/commit/85ff4b3cad2f1d523d632caeaff2ce81a5af1368))
* added menu option to hide/display whiteboard's toolbar ([2c9296a](https://github.com/mynaparrot/plugNmeet-client/commit/2c9296ac930114d2442c76847dd72024ab886dc9))
* display user's connection indicator during critical stage ([22672b5](https://github.com/mynaparrot/plugNmeet-client/commit/22672b53a6c50a7270eecf0d18f1890f87f49d79))
* remember last tab ([188a06a](https://github.com/mynaparrot/plugNmeet-client/commit/188a06acb47c350cb567d2a5c65ece116d45bffc))
* show numbered queue for raised hands ([d06a85b](https://github.com/mynaparrot/plugNmeet-client/commit/d06a85b62a39821a7ca1bf3a4af8f669a99537cf))
* show numbered queue for raised hands ([6ab1ffa](https://github.com/mynaparrot/plugNmeet-client/commit/6ab1ffa4e5462d16229d55223b18a4f02afb6092))
* sort participant list with raised hands first ([550ebe9](https://github.com/mynaparrot/plugNmeet-client/commit/550ebe95c252f9a7011d9dd843fb6d5e19a20a64))
* **whiteboard:** export to PDF ([7c74745](https://github.com/mynaparrot/plugNmeet-client/commit/7c747452402133cb8cd76510993f7566063cf384))
* **whiteboard:** export to PDF ([b579c96](https://github.com/mynaparrot/plugNmeet-client/commit/b579c9619d1fe23f289acebce11e38225c705121))


### Bug Fixes

* `0` will not downgrade to Good unless video is actually active and FPS is low ([f940c76](https://github.com/mynaparrot/plugNmeet-client/commit/f940c76ff79cef4015ac703203c9659bc035d117))
* added option for randomizing values ([33b453d](https://github.com/mynaparrot/plugNmeet-client/commit/33b453db46632d085372dc53ca3003134f98921f))
* added state if `outbound` track have any problem to flow ([f071ab2](https://github.com/mynaparrot/plugNmeet-client/commit/f071ab28a14e7c2dc6d119c42d53b5fb474a0313))
* added toast loading during merging file ([a184ce2](https://github.com/mynaparrot/plugNmeet-client/commit/a184ce21b441b225c1e49253b6b093b06b665c74))
* adjust zoom initially for presenter based on canvas width ([79b3a24](https://github.com/mynaparrot/plugNmeet-client/commit/79b3a24c0c5c58430538613059e8dd740bc3616e))
* adjust zoom of presenter whiteboard based on width ([e1623db](https://github.com/mynaparrot/plugNmeet-client/commit/e1623db9e28d0b70fe8429c670db7443fcca6a3f))
* adjusted few CSS ([dcfa49a](https://github.com/mynaparrot/plugNmeet-client/commit/dcfa49ac659ef2366c0c86304be54d72adea289b))
* allow to set partial values ([61349af](https://github.com/mynaparrot/plugNmeet-client/commit/61349af0ad549acd67184244ca683b04e214b3ca))
* allow to update waiting room message even no one joined + UI touch ([e9cea37](https://github.com/mynaparrot/plugNmeet-client/commit/e9cea378841a2ff07633738646ca7a9ba15dd9b4))
* bottom bar wasn't visible properly in mobile ([0d6c811](https://github.com/mynaparrot/plugNmeet-client/commit/0d6c811d3699f8654ae33075cc5731fb1ebe9970))
* bug in updating lock ([8d2460e](https://github.com/mynaparrot/plugNmeet-client/commit/8d2460e2a9182f7706eb568011e56c7ac9e2982d))
* cache images as wb `BinaryFileData` format ([7ac42f1](https://github.com/mynaparrot/plugNmeet-client/commit/7ac42f1523156d3eb77db993850f327dfdad3340))
* **chat:** order messages by client-local arrival index instead of sender sentAt (Fixes [#1062](https://github.com/mynaparrot/plugNmeet-client/issues/1062)) ([5d99a4f](https://github.com/mynaparrot/plugNmeet-client/commit/5d99a4f708f2d2cc11d84e74eece1642a93792a1))
* connectionQualityMonitor should start onetime after initializeConnection ([a21f52a](https://github.com/mynaparrot/plugNmeet-client/commit/a21f52a6a75b998866f19c20d0748bd7d7739313))
* consider video quality ([e8d576f](https://github.com/mynaparrot/plugNmeet-client/commit/e8d576f1de83890fdf6fb617a046c04d8b818c7c))
* create map with lowercase of language code ([0132c36](https://github.com/mynaparrot/plugNmeet-client/commit/0132c3662843c511f64185c9dc89fb7a36191e94))
* ensure sync happen in `refreshWhiteboardSignal` trigger ([080eabf](https://github.com/mynaparrot/plugNmeet-client/commit/080eabfa7014ab1b8fae766d63f545e71cc4a135))
* ensure url encoded when sharing link in chat ([6177d5f](https://github.com/mynaparrot/plugNmeet-client/commit/6177d5f7884899dd5b5f5ddbaa3df2f21d78069c))
* ensure we're not sending other chunks until first chunk is fully uploaded ([e1928a5](https://github.com/mynaparrot/plugNmeet-client/commit/e1928a55315068c97c57f9360da5c50fe4a7050b))
* export PDF was creating extra blank page ([d25a54d](https://github.com/mynaparrot/plugNmeet-client/commit/d25a54dc89d90999678fda3bee3429c492640f88))
* few clean up around new `reaction` feature ([f87e6d3](https://github.com/mynaparrot/plugNmeet-client/commit/f87e6d3a8a746ec3ea7d562d18dfe67cc76ba45a))
* file uploading was disabled if error happened + added refresh icon ([b0b884d](https://github.com/mynaparrot/plugNmeet-client/commit/b0b884d6c27fc8a94e68ecd66128949a695269e1))
* height problem ([06fa939](https://github.com/mynaparrot/plugNmeet-client/commit/06fa9392b9254eb627e63fd287adcdf2f8019a5f))
* implemented `autoRecoverTrack` in case flowing stopped ([bdd8fa0](https://github.com/mynaparrot/plugNmeet-client/commit/bdd8fa0e6cdc7dd325311482c8facc87b3e17160))
* improved `receiveQuality` calculation ([3adfbbd](https://github.com/mynaparrot/plugNmeet-client/commit/3adfbbdf4f855d3a67c5df9c480a2872b26b1a32))
* improved connection quality checking ([fffa467](https://github.com/mynaparrot/plugNmeet-client/commit/fffa467f081ee024b3db4df31c48ed1a21abc12b))
* improved design + info ([5419b36](https://github.com/mynaparrot/plugNmeet-client/commit/5419b36a2a5f11ce5cfc6c9213845b19acfe23df))
* improvement pip + local recording ([#1065](https://github.com/mynaparrot/plugNmeet-client/issues/1065)) ([1deae92](https://github.com/mynaparrot/plugNmeet-client/commit/1deae9273e33aadb5e6032f9e0a278a309b380a4))
* in tablet don't move camera set to bottom ([7631ee1](https://github.com/mynaparrot/plugNmeet-client/commit/7631ee13c12864b7ea3e0972ae8c0c38deb06cdc))
* moved `raised_hand` to its own `UserRaisedHand` message ([04a304c](https://github.com/mynaparrot/plugNmeet-client/commit/04a304c918226b25f2fa8f7ba34247293216dd46))
* new Crowdin updates ([30d609e](https://github.com/mynaparrot/plugNmeet-client/commit/30d609ef079a45940cbedd5b25fb14fe5ca5ad58))
* new Crowdin updates ([#1061](https://github.com/mynaparrot/plugNmeet-client/issues/1061)) ([6b9bda9](https://github.com/mynaparrot/plugNmeet-client/commit/6b9bda936269d2446b1136025dde15b9e0d13873))
* no reconcile for recorder ([8c8ab23](https://github.com/mynaparrot/plugNmeet-client/commit/8c8ab23f2fa42feded716868e68e4750b18fbcc9))
* optimized to store data of connection quality ([e2a7d16](https://github.com/mynaparrot/plugNmeet-client/commit/e2a7d16ab59060d2b1c43f7176ad30c4654a6c23))
* possible memory leaks by re-created `URL.createObjectURL` without clean up ([18aa108](https://github.com/mynaparrot/plugNmeet-client/commit/18aa108c9d1f88efa3cd32115a09ae6545f3bde9))
* possible race condition when selected mic/webcam in landing page ([ce3f7b1](https://github.com/mynaparrot/plugNmeet-client/commit/ce3f7b13fea395e31e7959a3a8eeb639b9869f15))
* prevent memory leaks in case multiple listeners add ([d1e7f30](https://github.com/mynaparrot/plugNmeet-client/commit/d1e7f300b7613ee5d0ce6245e8a525ee2416c83f))
* refine chat ordering for live messages and local restore ([cce1221](https://github.com/mynaparrot/plugNmeet-client/commit/cce12215c4a4ec149f73b266effe1756b29475ed))
* removed unnecessary const methods ([0335913](https://github.com/mynaparrot/plugNmeet-client/commit/0335913fe13e6549610966ade093bcd640fe020c))
* resume view while uploading external media ([52d4cff](https://github.com/mynaparrot/plugNmeet-client/commit/52d4cfffb78cea356aa2e1291a944b914d983138))
* separated each task to its own useEffect ([cea3863](https://github.com/mynaparrot/plugNmeet-client/commit/cea38636a38829bcf8158c36c3f3044ee9cd6d17))
* set `forceChunkSize` to `true` ([a7e39c2](https://github.com/mynaparrot/plugNmeet-client/commit/a7e39c2c8e0fa50c2f7ba446540d42b13d91dca7))
* update design of end button ([3c01953](https://github.com/mynaparrot/plugNmeet-client/commit/3c01953f15ca7bf099a351378f2c0cf0c7bdf3fa))
* use `debounce` to prevent rapid consecutive viewport updates + removed unfollow when scrolling ([70ae251](https://github.com/mynaparrot/plugNmeet-client/commit/70ae251b44c2b8ec8e768bfbe05b58975034a3dd))
* use chunk minimum size 10Mb ([2e8a5e9](https://github.com/mynaparrot/plugNmeet-client/commit/2e8a5e96dff816bf7627ef76430748ba5826ecf2))
* webcam layout problem in tablet/mobile ([5b9aea6](https://github.com/mynaparrot/plugNmeet-client/commit/5b9aea60aee057a0a2e7e8731002a2700aa0ccf1))
* whiteboard should scroll to boundary ([2d4e7d2](https://github.com/mynaparrot/plugNmeet-client/commit/2d4e7d2acbbcc6f6bb903e95920008524699391c))
* whiteboard viewpoint mismatched between different screen size ([b693676](https://github.com/mynaparrot/plugNmeet-client/commit/b69367611fd125900d6fa48ff4ae7de6ba926bc3))
* window resizing event wasn't firing ([78390b0](https://github.com/mynaparrot/plugNmeet-client/commit/78390b05088d7c75bc352d640fa5af71179e856c))

## [2.2.0](https://github.com/mynaparrot/plugNmeet-client/compare/v2.1.9...v2.2.0) (2026-05-31)


### Features

* added recorder bot controlling options ([bc2f6cd](https://github.com/mynaparrot/plugNmeet-client/commit/bc2f6cdff4b705fe840667138996a383e47dea6a))
* added recorder bot controlling options ([1c0f27f](https://github.com/mynaparrot/plugNmeet-client/commit/1c0f27fe7ad6a630712a5cf1c9d89b19e8f890b1))
* added recorder bot options ([b6d351e](https://github.com/mynaparrot/plugNmeet-client/commit/b6d351e50168ab12c5a4564e31849dbfdaf2c4d0))


### Bug Fixes

* active-speakers visibility wasn't always on top ([8b692b6](https://github.com/mynaparrot/plugNmeet-client/commit/8b692b62620cda0cfc1b0fd065cb2be16b1ecb0c))
* added configurable `speakingThreshold` and now default `0.1` ([b629da0](https://github.com/mynaparrot/plugNmeet-client/commit/b629da04c739131eb511bc8b1d387f2b940f27c1))
* added officeFileTypes in input accept ([22d231e](https://github.com/mynaparrot/plugNmeet-client/commit/22d231ef20f4e570e855b8ab05dd106cbb3db0b6))
* append whiteboard files from notification ([5b6c883](https://github.com/mynaparrot/plugNmeet-client/commit/5b6c883b9c0dc11423154d3007fab5987f843a56))
* better error handling ([bd7f58a](https://github.com/mynaparrot/plugNmeet-client/commit/bd7f58a2aaa38e0cb199bfe1d942ee7b94d469ca))
* bump deps ([7f8f5ee](https://github.com/mynaparrot/plugNmeet-client/commit/7f8f5ee14b8c0cb5491ef94f9312b0fa1e4a3177))
* bump proto ([0be1c2f](https://github.com/mynaparrot/plugNmeet-client/commit/0be1c2fcdfb72bd04d552a4ae854209a38541132))
* bump sdks ([9b64f81](https://github.com/mynaparrot/plugNmeet-client/commit/9b64f8129696216e6f4fa1f6752502dc49196b2b))
* display message when no AI features are available ([c9270d9](https://github.com/mynaparrot/plugNmeet-client/commit/c9270d973329402936b65803a872a52116bcee98))
* duration counter wasn't displaying correctly ([4974cee](https://github.com/mynaparrot/plugNmeet-client/commit/4974ceed94c801b5a7c76c758072404a8552d501))
* microphone mute/unmute wasn't handling properly ([ff5983c](https://github.com/mynaparrot/plugNmeet-client/commit/ff5983c15ec01608d3a23fd1519d496a2ff42623))
* migrate to use default file based uploading ([618cfd2](https://github.com/mynaparrot/plugNmeet-client/commit/618cfd2107c822a58b3abcf302c7c5e2f79aa396))
* moved analytics to hook ([560c177](https://github.com/mynaparrot/plugNmeet-client/commit/560c177d778ca05371f89c40fbaf863f7e184d6c))
* muteOnStart wasn't working properly ([d028f74](https://github.com/mynaparrot/plugNmeet-client/commit/d028f74e9e2bec39ac520ea6c4a236226958b8ec))
* new Crowdin updates ([12b97a1](https://github.com/mynaparrot/plugNmeet-client/commit/12b97a130bde35f8a33f7da5ea45ad2b3c7925e7))
* new Crowdin updates ([906ecfb](https://github.com/mynaparrot/plugNmeet-client/commit/906ecfb374d16b8623ba8c93f817734b128bf88d))
* new Crowdin updates ([4c07d38](https://github.com/mynaparrot/plugNmeet-client/commit/4c07d38f21e8258b83783777e9d44a32150eb15f))
* simplified error message ([4657e51](https://github.com/mynaparrot/plugNmeet-client/commit/4657e51cfce6cf6fbafa709a474acf4dcc7559d0))
* system chat message wasn't handling correctly ([ae943e2](https://github.com/mynaparrot/plugNmeet-client/commit/ae943e21bf91839bef60f94d3c16514569645d00))
* type in `speakingThreshold` ([119cc7e](https://github.com/mynaparrot/plugNmeet-client/commit/119cc7e72fe96a4e500bb663ee23653729175082))
* typo in class name ([a52ec97](https://github.com/mynaparrot/plugNmeet-client/commit/a52ec973ca830706f24ecb2f1b9cc22fb0037a9a))

## [2.1.9](https://github.com/mynaparrot/plugNmeet-client/compare/v2.1.8...v2.1.9) (2026-05-09)


### Bug Fixes

* bump actions ([88df64f](https://github.com/mynaparrot/plugNmeet-client/commit/88df64fef59199358c6f0fdf49813a6f9312cd51))
* bump actions ([72236c3](https://github.com/mynaparrot/plugNmeet-client/commit/72236c390cfb5b2361615c4ed2f9ecc3157672a0))
* bump deps ([5898563](https://github.com/mynaparrot/plugNmeet-client/commit/589856357cbaecfac4daed0cbec16a790b926e1b))
* bump deps ([c33889a](https://github.com/mynaparrot/plugNmeet-client/commit/c33889ab87b3198e4d79998af7103a353ac84cec))
* bump proto ([db13125](https://github.com/mynaparrot/plugNmeet-client/commit/db1312546d45c452de35ebaedc1eaaabb4e9c163))
* check contrast ratio before applying custom design for better view ([ce4d806](https://github.com/mynaparrot/plugNmeet-client/commit/ce4d80667d0be8cc3cc79cc27bd10a4cfcf3d0ab))
* new Crowdin updates ([44c2953](https://github.com/mynaparrot/plugNmeet-client/commit/44c2953c0419a1956df1ae82b243e63c5ca3828c))
* removed contrast checker and let user check and apply according to their need ([d5173d8](https://github.com/mynaparrot/plugNmeet-client/commit/d5173d8872d771185140eb8846900c6fd9da2259))
* **screenshare:** Handle share cancellation and add error notification, fixed: [#1030](https://github.com/mynaparrot/plugNmeet-client/issues/1030) ([1085b4d](https://github.com/mynaparrot/plugNmeet-client/commit/1085b4de08ce8e174505f1a6d3edc6da0215fffc))
* update language strings ([9ae14d8](https://github.com/mynaparrot/plugNmeet-client/commit/9ae14d85927d3fadf5dbaa09e2754400973b3c17))
* update language strings ([ada3cba](https://github.com/mynaparrot/plugNmeet-client/commit/ada3cba5aaec2f31dffdca58819a01981d1fc976))
* use value from declared + deps update ([2aacf4e](https://github.com/mynaparrot/plugNmeet-client/commit/2aacf4ee3a94b6548ad4a5d3b8fcb22c39d7d405))

## [2.1.8](https://github.com/mynaparrot/plugNmeet-client/compare/v2.1.7...v2.1.8) (2026-04-21)


### Bug Fixes

* bump deps ([7cc974a](https://github.com/mynaparrot/plugNmeet-client/commit/7cc974a95ee1acf208cf24c8c4b0ad0067bd7baa))
* Empty Video Stream was giving LK brandwidth algo false-positive result ([863bb96](https://github.com/mynaparrot/plugNmeet-client/commit/863bb96998db253856a19570d27f4e3d15c3aa24))
* **feat:** new option `fallback_on_flapping` for turn server ([79564f1](https://github.com/mynaparrot/plugNmeet-client/commit/79564f10913a65427d11ccf148cd8f94190e31e5))
* header tab size problem ([6d9358c](https://github.com/mynaparrot/plugNmeet-client/commit/6d9358c1379694fa99e47fcfeb73e05fb28353d8))
* original message was translated for owner as well ([9839a88](https://github.com/mynaparrot/plugNmeet-client/commit/9839a88326a59279a630e6abe48bfbc7a000cf3b))
* remove `replaceTrack` track as it's creating problem with bandwidth algo ([6a00290](https://github.com/mynaparrot/plugNmeet-client/commit/6a002900af9d04d32a5eb713d41fb2758154beae))
* reverted back ([998a8aa](https://github.com/mynaparrot/plugNmeet-client/commit/998a8aa321b3967db52c177ee27115f8568d9c2b))

## [2.1.7](https://github.com/mynaparrot/plugNmeet-client/compare/v2.1.6...v2.1.7) (2026-04-09)


### Bug Fixes

* **critical:** duplicate event was sending because of using same subject for both JS and Core pub/sub ([4bf7815](https://github.com/mynaparrot/plugNmeet-client/commit/4bf7815b1ded941835adde07bf9becf8a1935f62))

## [2.1.6](https://github.com/mynaparrot/plugNmeet-client/compare/v2.1.5...v2.1.6) (2026-04-02)


### Bug Fixes

* better to use `onInitialize` to set `ExcalidrawImperativeAPI` ([e1635fa](https://github.com/mynaparrot/plugNmeet-client/commit/e1635fa30ca04561af42ad87f543e00ed8d11b81))
* bug fix and improved LTI ([5df719c](https://github.com/mynaparrot/plugNmeet-client/commit/5df719c4ea3bc086f83f05e361911f26bf9119a2))
* bump `vite` ([1ea0108](https://github.com/mynaparrot/plugNmeet-client/commit/1ea01087b041553584b13c068604edf84aa70bed))
* bump deps ([16d1d94](https://github.com/mynaparrot/plugNmeet-client/commit/16d1d9470928e97edbd618d698cd06dcc542d762))
* bump deps ([a7fff52](https://github.com/mynaparrot/plugNmeet-client/commit/a7fff520761d3a1a931f0159fdbaec8cb51d1c66))
* bump deps ([96f2ecb](https://github.com/mynaparrot/plugNmeet-client/commit/96f2ecbb5e5b7c148202ba48c695caff2a371e1b))
* continue looping without waiting ([f68b596](https://github.com/mynaparrot/plugNmeet-client/commit/f68b59669109e5d499062f75c04608fe5f920373))
* improve display VB + clear properly ([371e166](https://github.com/mynaparrot/plugNmeet-client/commit/371e166ecd6a96b7dd7ffe90e44af747fe7b3976))
* load models during bootup and cache for loading faster next time ([d734345](https://github.com/mynaparrot/plugNmeet-client/commit/d734345994be74815727d06cd6c04dbaf22925ef))
* **LTI:** logic + style ([6b9bb62](https://github.com/mynaparrot/plugNmeet-client/commit/6b9bb62e554b0bab0e3a2b5e323c539d780c0a92))
* missed to update token :( ([225af75](https://github.com/mynaparrot/plugNmeet-client/commit/225af75ecc9ccba4c046c018e0d02591950d96f7))
* **nats:** Implemented new system pub/sub core channel and moved `sendAnalyticsData` to use it. ([f583fc8](https://github.com/mynaparrot/plugNmeet-client/commit/f583fc8653f58e1c95a8a3b2eebad29de2b98216))
* prevent echo back to sender ([0323d34](https://github.com/mynaparrot/plugNmeet-client/commit/0323d34df5f0487310ab1909c976aa9262fa6c36))
* recorder chat was not auto scrolling ([260fcee](https://github.com/mynaparrot/plugNmeet-client/commit/260fcee950838f36983e37d575a7449408b5d530))
* **refactor:** virtual background replaced with `@twilio/video-processors` library ([096b9e6](https://github.com/mynaparrot/plugNmeet-client/commit/096b9e65115b7749e1339155c7694ce909c6d470))
* **refactor:** virtual background replaced with `@twilio/video-processors` library ([7b7d125](https://github.com/mynaparrot/plugNmeet-client/commit/7b7d125272598abfaf4ed13cf6f1348c8adb0284))
* removed deprecated option ([f3daa44](https://github.com/mynaparrot/plugNmeet-client/commit/f3daa44a8a1c5c0cde83bb0d856d355a7fdecbda))
* Separate NATS & LK subscription logic into handler ([a63fbb1](https://github.com/mynaparrot/plugNmeet-client/commit/a63fbb1f8079b6e82eb107787036a9e9e85c4aa2))
* Separate NATS & LK subscription logic into handler ([57d8aaa](https://github.com/mynaparrot/plugNmeet-client/commit/57d8aaa78c642fd1fccf2aee9061e9560bab379c))
* use `CorsWorker` from `[@twilio](https://github.com/twilio)` ([e5ba2ea](https://github.com/mynaparrot/plugNmeet-client/commit/e5ba2eabbb4d68d1605cbaa5fcf3dd253f3d84c3))
* use recommended resolution ([5003c52](https://github.com/mynaparrot/plugNmeet-client/commit/5003c52ff2f9c1099da933794fd57721a9a12ffa))
* with new option `stripBase` ([6e8151d](https://github.com/mynaparrot/plugNmeet-client/commit/6e8151d2bab764234a3a7d0c53a3c6e5bed03cf8))

## [2.1.5](https://github.com/mynaparrot/plugNmeet-client/compare/v2.1.4...v2.1.5) (2026-03-02)


### Bug Fixes

* because of race-condition same track was publishing multiple times ([82fdcbc](https://github.com/mynaparrot/plugNmeet-client/commit/82fdcbc62ebd12d5ddc4ac28b0309e7ce9326a67))
* bump deps ([ec36279](https://github.com/mynaparrot/plugNmeet-client/commit/ec362790cfc2babb6e96279bf65ac0c9e9385e74))
* configurable option to `fallback_turn` when connection bad ([5870443](https://github.com/mynaparrot/plugNmeet-client/commit/58704439489c3d3ff2728bbb11e8f4fd79f702f4))
* deps upgrade ([5222420](https://github.com/mynaparrot/plugNmeet-client/commit/5222420d24136cea40636ac1af78fdd417274d66))
* disable `relay` for mobile firefox for the moment. ([76def67](https://github.com/mynaparrot/plugNmeet-client/commit/76def67f03b594c9a29ef4416300f2f33451f302))
* don't process for firefox mobile for the moment ([3edf0bc](https://github.com/mynaparrot/plugNmeet-client/commit/3edf0bcb3587759ff1f951749a2c996988032deb))
* **feat:** option to configure custom turn servers ([278923c](https://github.com/mynaparrot/plugNmeet-client/commit/278923cdd1af0c55d969c2ac93eb75873aa35a7d))
* **feat:** option to configure custom turn servers ([034aeae](https://github.com/mynaparrot/plugNmeet-client/commit/034aeae0de6b1a6769157241e9b37badaf2b7a19))
* nats connection tag name ([38aec54](https://github.com/mynaparrot/plugNmeet-client/commit/38aec54320b9757347558ca1a1a21d701a50868c))
* new Crowdin updates ([3b84db6](https://github.com/mynaparrot/plugNmeet-client/commit/3b84db6d65f5cd059357ae653a29658805ed8fc9))
* option to configure `enableAdaptiveStream` ([6b71b25](https://github.com/mynaparrot/plugNmeet-client/commit/6b71b2546160a7d87a9250739bcd326624c9ca5c))
* option to set `fallbackTimerDuration` in server config ([81fb2f1](https://github.com/mynaparrot/plugNmeet-client/commit/81fb2f1309a7e1038f5d7ea78dc263dee22ae093))
* prevent duplicate click while sharing screen task in progress ([6de8fac](https://github.com/mynaparrot/plugNmeet-client/commit/6de8faccb6a71e2323d03d0c3e9f345f376d3e8a))
* trying to send message when nats disconnected ([779a77f](https://github.com/mynaparrot/plugNmeet-client/commit/779a77f5899a0401abb2fcb97a192eb7d0e39ed2))
* use Map for O(1) lookups ([e8beebf](https://github.com/mynaparrot/plugNmeet-client/commit/e8beebf73228dfe64b9659ddcf8013f33c02f2e9))
* use timer to execute fallback ([d6857db](https://github.com/mynaparrot/plugNmeet-client/commit/d6857db46f680ec1ff7bfffde62c46fb7421f945))
* video participant race condition upon ws disconnection ([1eccebf](https://github.com/mynaparrot/plugNmeet-client/commit/1eccebf71e419dd7be19be27fb0c2222d67fb92e))
* video participant race condition upon ws disconnection ([439f8af](https://github.com/mynaparrot/plugNmeet-client/commit/439f8af1882fd782f786d0035e2ad7263a2ce076))
* webcam toggle was loosing virtual background ([882b561](https://github.com/mynaparrot/plugNmeet-client/commit/882b561154cbc8b0b4ba1ab45c6a707d4c4094f7))

## [2.1.4](https://github.com/mynaparrot/plugNmeet-client/compare/v2.1.3...v2.1.4) (2026-02-11)


### Bug Fixes

* `pauseUpstream` when we're not connected with NATS ([669da1b](https://github.com/mynaparrot/plugNmeet-client/commit/669da1bacf6deb9eafa63170fbeeedad695c427f))
* better to use `switch` ([fa2b468](https://github.com/mynaparrot/plugNmeet-client/commit/fa2b4689acd0ed449d8e6707c21a3761cd354716))
* ensure DB connected before operation ([9a7024b](https://github.com/mynaparrot/plugNmeet-client/commit/9a7024bde4ead9db14076eec516b09b08ce6d50d))
* ensure NATS is connected for using any service ([aca2c6f](https://github.com/mynaparrot/plugNmeet-client/commit/aca2c6f9e91cb67f1dafa1e412cb93c4cb0e210c))
* **feature:** implemented PiP using upcoming `DocumentPictureInPicture` feature ([0bdaeec](https://github.com/mynaparrot/plugNmeet-client/commit/0bdaeec9a12880ebc283f954b154f0fc1286ac90))
* **feature:** implemented PONG from server to client to detect backend server's responsiveness ([34b8101](https://github.com/mynaparrot/plugNmeet-client/commit/34b81017d31258b2dca6f7f9276ef340e63ef46e))
* follow NATS ping interval same as application ([ca3500e](https://github.com/mynaparrot/plugNmeet-client/commit/ca3500e7ccb62031849da7920504d58671ae5ba4))
* for VB use `webgl2` as default pipeline with fallback to `canvas2dCpu` ([3b4238c](https://github.com/mynaparrot/plugNmeet-client/commit/3b4238c6c766000dd4099916a8661531584e4e11))
* new Crowdin updates ([35dfe66](https://github.com/mynaparrot/plugNmeet-client/commit/35dfe6656a7d605eb20f2adaf0f35c377473d924))
* problem with crossOrigin ([7b4fb62](https://github.com/mynaparrot/plugNmeet-client/commit/7b4fb62132a2da1c4ed0ab88708c2922311d4ac5))
* spacing issue ([ea46de3](https://github.com/mynaparrot/plugNmeet-client/commit/ea46de386824226a6ce6879006912c15058ef1a3))
* spacing issue ([8cf54f2](https://github.com/mynaparrot/plugNmeet-client/commit/8cf54f29ef9b9fd5b9888e55db75da4ed8783060))
* toast wasn't cleaning ([18ed195](https://github.com/mynaparrot/plugNmeet-client/commit/18ed195c46935868d49a433226fb742dff7d44cf))
* upgrade excalidraw to latest RC ([ea96d99](https://github.com/mynaparrot/plugNmeet-client/commit/ea96d9939105e38a4ab4b56c027ccfc89ba569fd))
* whiteboard style ([fc09589](https://github.com/mynaparrot/plugNmeet-client/commit/fc09589dc394a0d173a008df6b0d1fd104274528))
* whiteboard style ([2c3843a](https://github.com/mynaparrot/plugNmeet-client/commit/2c3843a6484cb2219189f9818745a01e0ab1e470))

## [2.1.3](https://github.com/mynaparrot/plugNmeet-client/compare/v2.1.2...v2.1.3) (2026-01-31)


### Bug Fixes

* deliver private messages routed by server through private channel ([3334261](https://github.com/mynaparrot/plugNmeet-client/commit/3334261126763fc70368cd4986a15f5339bce8b9))

## [2.1.2](https://github.com/mynaparrot/plugNmeet-client/compare/v2.1.1...v2.1.2) (2026-01-30)


### Bug Fixes

* wrong filtering of data ([5a1d213](https://github.com/mynaparrot/plugNmeet-client/commit/5a1d213877af40cc170ccfd359d5a334ab25c07e))

## [2.1.1](https://github.com/mynaparrot/plugNmeet-client/compare/v2.1.0...v2.1.1) (2026-01-30)


### Bug Fixes

* bump deps ([53de031](https://github.com/mynaparrot/plugNmeet-client/commit/53de031de6948fad6d3264c1eb3fa5e1c494cc96))
* clean up + bump proto ([0835005](https://github.com/mynaparrot/plugNmeet-client/commit/0835005c2ce16b896bd59595e77e3bbc2828bce7))
* deps update ([0540223](https://github.com/mynaparrot/plugNmeet-client/commit/0540223928193294138c7994c7a8ff934b5ecc0a))
* **deps:** update dependency axios to v1.13.3 ([8867b4c](https://github.com/mynaparrot/plugNmeet-client/commit/8867b4c648f88776db2830918ba7719e95bdf56d))
* **deps:** update dependency axios to v1.13.3 ([a84c262](https://github.com/mynaparrot/plugNmeet-client/commit/a84c26246fda247d39013aed2d60f00ac0f2c77f))
* merged notification into application ([0d81614](https://github.com/mynaparrot/plugNmeet-client/commit/0d81614768414649277aa1ad9e579216a400e935))
* migrate chat to core pub/sub ([307c735](https://github.com/mynaparrot/plugNmeet-client/commit/307c735977b82de910f3e960108dcd36123c7604))
* nats optimisation ([2141234](https://github.com/mynaparrot/plugNmeet-client/commit/2141234e0e61cf69388e396253462f31bbdbb2f8))
* nats optimisation ([4547a08](https://github.com/mynaparrot/plugNmeet-client/commit/4547a0882848f60b31a02fde934341e3b9dd3668))
* new Crowdin updates ([cf973d0](https://github.com/mynaparrot/plugNmeet-client/commit/cf973d03d838e21567e007b10856fc417adab3d4))
* new Crowdin updates ([fc6ed1a](https://github.com/mynaparrot/plugNmeet-client/commit/fc6ed1aed227bce45cd67ab0d776c51a7bee20e9))
* periodically sync users and reconcile ([8fb8bc0](https://github.com/mynaparrot/plugNmeet-client/commit/8fb8bc0390cc18966060826ad569eb01d1f0f5b4))
* update the data flow ([55f78f8](https://github.com/mynaparrot/plugNmeet-client/commit/55f78f8a0251f3a3767c41ac7eb53e385f669f1c))
* use nats core pub/sub for high-performance, loss-tolerant events like `TRANSCRIPTION_OUTPUT_TEXT` ([74b1f17](https://github.com/mynaparrot/plugNmeet-client/commit/74b1f178fce4d611ad2e039190fcf133f012bc91))

## [2.1.0](https://github.com/mynaparrot/plugNmeet-client/compare/v2.0.3...v2.1.0) (2026-01-21)


### Features

* SIP dial-in ([816b37e](https://github.com/mynaparrot/plugNmeet-client/commit/816b37ef0975b902048953c04aaf073bb972ba2a))
* SIP dial-in ([6a4299d](https://github.com/mynaparrot/plugNmeet-client/commit/6a4299d420b0799df7a67e2dea5cb1d3992231c9))


### Bug Fixes

* bump proto ([e4f02e2](https://github.com/mynaparrot/plugNmeet-client/commit/e4f02e2dd03fe676e9afc786fb50ae9850e2907d))
* dependencies update ([a20350a](https://github.com/mynaparrot/plugNmeet-client/commit/a20350a36d601ad7ffeecee26f70e0d44aca17e7))
* header tab design ([e2d5e36](https://github.com/mynaparrot/plugNmeet-client/commit/e2d5e36028bded7e214555667575b7c2ccd5368f))
* invalid avatar for SIP phone ([438d1d3](https://github.com/mynaparrot/plugNmeet-client/commit/438d1d30f315286509ca4c34a7bab71f4ece386f))
* **layout:** Improve active speaker re-ordering logic ([9f52cd3](https://github.com/mynaparrot/plugNmeet-client/commit/9f52cd3a90f56efa89a95c56095ed10a3a1fcc90))
* mask phone number in proper way ([41f4123](https://github.com/mynaparrot/plugNmeet-client/commit/41f412350226765b665a1ae1ab0052f5a75a40b8))
* new Crowdin updates ([c514b25](https://github.com/mynaparrot/plugNmeet-client/commit/c514b2514762c6728426de6fd11f68d8e4e93e42))
* new Crowdin updates ([692e047](https://github.com/mynaparrot/plugNmeet-client/commit/692e047cbda235375951dda25c340a0cafd215f6))
* new Crowdin updates ([b27c667](https://github.com/mynaparrot/plugNmeet-client/commit/b27c66727287ddf69e6917ebbdf0110ba052ebf0))
* next/prev button height issue ([5500fd8](https://github.com/mynaparrot/plugNmeet-client/commit/5500fd872c91486d38d96afc4b1edb975aae08a7))
* on disconnect close all tracks ([8c4096f](https://github.com/mynaparrot/plugNmeet-client/commit/8c4096f731c5c3d27116d6a8f62668059b778b50))
* option to set max number of visible webcams ([19cc268](https://github.com/mynaparrot/plugNmeet-client/commit/19cc268e44705b3baf0016ecb2ef76918ba83964))
* removed deprecated `speechServices` ([3c51af8](https://github.com/mynaparrot/plugNmeet-client/commit/3c51af8d63785bf69514cbf88c9be6ca1fbc3378))
* SIP design + logic ([b13b5b1](https://github.com/mynaparrot/plugNmeet-client/commit/b13b5b14e767f7b0879385ef349d9db936e8d4e8))
* SIP user name ([5d44a47](https://github.com/mynaparrot/plugNmeet-client/commit/5d44a47c038e695967833835b1637a99449c2a58))
* use sip provided name ([fe705fa](https://github.com/mynaparrot/plugNmeet-client/commit/fe705fa2c6abd6638d3d9a172bf79daea8e3c805))

## [2.0.3](https://github.com/mynaparrot/plugNmeet-client/compare/v2.0.2...v2.0.3) (2026-01-12)


### Bug Fixes

* added missing string ([6062f37](https://github.com/mynaparrot/plugNmeet-client/commit/6062f37c22ff40974cd0f5452a672cdc1a02c4d4))
* config of `focusActiveSpeakerWebcam` was not working ([6b5fb2c](https://github.com/mynaparrot/plugNmeet-client/commit/6b5fb2c6c02399cb16a209bd1ba1073d8ff2b955))
* **nats:** Prevent head-of-line blocking in MessageQueue ([91a7417](https://github.com/mynaparrot/plugNmeet-client/commit/91a74177f5d2b3e3265da9ef5e556f4973e89ff9))
* new Crowdin updates ([56ba01d](https://github.com/mynaparrot/plugNmeet-client/commit/56ba01ddbfa926f7eceda18d24d7667bf698f6a2))
* ping more frequently ([4226d06](https://github.com/mynaparrot/plugNmeet-client/commit/4226d062bbb4b7ec099af43b52fca2d3ac17f3a0))
* **refactor:** migrate whiteboard & dataChannel to use nats core pub/sub for low latency as jetstream seems very slow ([df5e0a0](https://github.com/mynaparrot/plugNmeet-client/commit/df5e0a023d2b42b044a8c3dad86502d009ddc7c8))

## [2.0.2](https://github.com/mynaparrot/plugNmeet-client/compare/v2.0.1...v2.0.2) (2025-12-26)


### Bug Fixes

* display ai text icon ([a2ee4d3](https://github.com/mynaparrot/plugNmeet-client/commit/a2ee4d307345ec1f5293c90d74d931f474c4519b))
* draggable components & header ([2676396](https://github.com/mynaparrot/plugNmeet-client/commit/26763963dd9ca0be172ea34bb7d693088b81d746))
* icon hide for mobile ([ef5925c](https://github.com/mynaparrot/plugNmeet-client/commit/ef5925c250debd9563289c47ae69b357b12909dd))
* invalid customDesign param ([29d169d](https://github.com/mynaparrot/plugNmeet-client/commit/29d169d8e05a54d7834b5773b3c579080f0c78e9))
* use try..catch to handle error better way ([e17338b](https://github.com/mynaparrot/plugNmeet-client/commit/e17338be27e20e8f32344998c1792162d67e4690))

## [2.0.1](https://github.com/mynaparrot/plugNmeet-client/compare/v2.0.0...v2.0.1) (2025-12-22)


### Bug Fixes

* bug in recorder's user counting ([4dee807](https://github.com/mynaparrot/plugNmeet-client/commit/4dee807490645abf7f5ec78e172b14fec0a52a50))
* clean up deprecated code ([11fbf59](https://github.com/mynaparrot/plugNmeet-client/commit/11fbf59b6ff16110e1b03ad4c9873be67da279ed))
* use redux to get actual data of users ([15d3068](https://github.com/mynaparrot/plugNmeet-client/commit/15d306839a2b1358ecce7f81fa2b55d52273b347))

## [2.0.0](https://github.com/mynaparrot/plugNmeet-client/compare/v1.7.5...v2.0.0) (2025-12-20)


### ⚠ BREAKING CHANGES

* breaking changes in new UI + API

### Features

* ability to download transcription in vtt format ([1d96bcc](https://github.com/mynaparrot/plugNmeet-client/commit/1d96bcc7d58cb0fa5ed7a38a31becf59c3e18663))
* added new config option `disableDarkMode` & renamed `right_side_bg_color` =&gt; `right_panel_bg_color` with backward compatibility ([2f5b6c7](https://github.com/mynaparrot/plugNmeet-client/commit/2f5b6c7976da50f690020452ddc91f4ce416e485))
* added progress bar to indicate uploading progress ([a96ce0c](https://github.com/mynaparrot/plugNmeet-client/commit/a96ce0c87a487f6011568ab7b1d5056201a59c62))
* AI Assistant Chat ([541f876](https://github.com/mynaparrot/plugNmeet-client/commit/541f876cbd874f8ebb084e72bb89524093228eda))
* allow to add multiple links ([3d094b8](https://github.com/mynaparrot/plugNmeet-client/commit/3d094b81eb4a86efaeb5d6436376d31f9402af29))
* breaking changes in new UI + API ([6b0fc16](https://github.com/mynaparrot/plugNmeet-client/commit/6b0fc1649a8c1bfcd1c5d771541cff9afad1fa61))
* **breakout-room:** added button to push invitation ([1d9ab90](https://github.com/mynaparrot/plugNmeet-client/commit/1d9ab900f7b2941aa0359f2061a4f92369b0695b))
* **breakout-room:** invalid userId ([7f98407](https://github.com/mynaparrot/plugNmeet-client/commit/7f98407f1d954df49d39e8d021c1f978e90c3456))
* designCustomization support both in JS Object or JSON format ([f875be6](https://github.com/mynaparrot/plugNmeet-client/commit/f875be66da631538c28438a7b6645f77682c3089))
* display notification while talking in muted state ([98f0bb5](https://github.com/mynaparrot/plugNmeet-client/commit/98f0bb5b9e9f7f042e1a42337e879deb14614072))
* Insights framework ([ae4a75f](https://github.com/mynaparrot/plugNmeet-client/commit/ae4a75f5839dcb4dcafae66a4f4befecef3c3c94))
* **refactor:** migrate to single object configuration with backward compatibility ([ae5d4ed](https://github.com/mynaparrot/plugNmeet-client/commit/ae5d4ed99dd3655ef6394b342945f7d056b4351f))
* **refactor:** moved InsightsAiTextChat from panel to separate Draggable panel ([a94e446](https://github.com/mynaparrot/plugNmeet-client/commit/a94e4465f0aee1a0acc8b81e4f525e49eb4238e2))
* replaced `localStorage` with `indexedDB` ([4194c3e](https://github.com/mynaparrot/plugNmeet-client/commit/4194c3ecc8260cad11da048cf81c35271ba94de1))
* store speech to text data in local DB ([3371384](https://github.com/mynaparrot/plugNmeet-client/commit/33713840c10b632594c44a98f2e8495e424860ef))
* use single side panel logic ([cc23fd1](https://github.com/mynaparrot/plugNmeet-client/commit/cc23fd1da4a6db13bbb0ffd8911fa340042f8789))
* webcams layout calculation for mobile + tablet ([8027ae9](https://github.com/mynaparrot/plugNmeet-client/commit/8027ae9bc08e9e1d8814c73ecbfde223fc60b3e4))
* **whiteboard:** save valid data in local storage upon change ([5ff1b9e](https://github.com/mynaparrot/plugNmeet-client/commit/5ff1b9edd82a443b78cd792695c18f3cdf2946df))


### Bug Fixes

* `AudioContext` was created too early ([b1124db](https://github.com/mynaparrot/plugNmeet-client/commit/b1124db514334c87cd6d15adf61df1aea80b86aa))
* add back icon ([aa5d98f](https://github.com/mynaparrot/plugNmeet-client/commit/aa5d98fbea0b5a9dd918096ab9bc338019beab31))
* added release please ([fe34f55](https://github.com/mynaparrot/plugNmeet-client/commit/fe34f55417fd29e82b31f6f73ef184ee0fa04d5a))
* adjusted messages in landing page ([3e2360f](https://github.com/mynaparrot/plugNmeet-client/commit/3e2360fd79b041a39b2a1714dc0ff34f88bd71ef))
* adjusted with new API ([07baad3](https://github.com/mynaparrot/plugNmeet-client/commit/07baad38b1109f36168e02ef8a9ade1b9b73251e))
* allow to configure `DB_MAX_AGE_MS` value ([6abda6a](https://github.com/mynaparrot/plugNmeet-client/commit/6abda6ae71e4ea504cf60a48b00cc14f6f6d55fe))
* allow to configure `DB_MAX_AGE_MS` value ([3c6e7d5](https://github.com/mynaparrot/plugNmeet-client/commit/3c6e7d57b91ba27f68d6388b643b0d8992549cc5))
* breakpoint ([c14497c](https://github.com/mynaparrot/plugNmeet-client/commit/c14497c52b191c8187a6c15226bccc3c0244ea70))
* **bug:** collaborator wasn't cleanup properly when right update ([dadf7cd](https://github.com/mynaparrot/plugNmeet-client/commit/dadf7cd9743b0dd1826f1226fd7dfac2b0f19918))
* bump deps ([0f8dac3](https://github.com/mynaparrot/plugNmeet-client/commit/0f8dac36c77b61524b668cdabfe54b60c3dfff22))
* bump proto ([daf57fe](https://github.com/mynaparrot/plugNmeet-client/commit/daf57fe626d4fc452ff1181617b3997e1cebca99))
* bump proto ([1bdc64b](https://github.com/mynaparrot/plugNmeet-client/commit/1bdc64b3ed5ac8bab8e66e0d0276ee3a2764a006))
* consider not to clean everything ([8dcdac4](https://github.com/mynaparrot/plugNmeet-client/commit/8dcdac408267ca23e43f658a07d2d429419177a6))
* customization ([d026391](https://github.com/mynaparrot/plugNmeet-client/commit/d0263912e1332f0d4481c9341311552873620d97))
* dependencies update ([b5415d5](https://github.com/mynaparrot/plugNmeet-client/commit/b5415d5e92c0cc87000163d59eaea5f590b7b456))
* **design:** added better lock design ([8f8ffac](https://github.com/mynaparrot/plugNmeet-client/commit/8f8ffac1db557aaf30633a48ecd5dcaa2f00b5c1))
* designCustomization and muted toltip ([01f232a](https://github.com/mynaparrot/plugNmeet-client/commit/01f232a1cf2116cbaf17b2b5f63a0508b23c0c31))
* disable button when working ([f7babe4](https://github.com/mynaparrot/plugNmeet-client/commit/f7babe400321b66a803150bce8a6e3c4bcb66e39))
* don't show error when `connection draining` ([3f1fa2e](https://github.com/mynaparrot/plugNmeet-client/commit/3f1fa2eafa38dd4eb736aae0805e072c567c5c1f))
* **e2ee:** instead of using a static salt, we can use room sid as unique ([717ce0d](https://github.com/mynaparrot/plugNmeet-client/commit/717ce0dc0966467202e9c2d5616512fc86d075c3))
* enabled `inconsistentCjsInterop` for `react-player` ([6884fc2](https://github.com/mynaparrot/plugNmeet-client/commit/6884fc2a8b61cae9a4c84cb8005bfa18e1987bba))
* fixed the sequence of initialization ([05e4362](https://github.com/mynaparrot/plugNmeet-client/commit/05e43622c7346348a0732db87ac2f959eafaea64))
* hide ScrollDown button when not scrolling ([4e46d83](https://github.com/mynaparrot/plugNmeet-client/commit/4e46d8335f7a29a81b174683bb721551c231ef91))
* icons in the menu for small devices ([0fa3162](https://github.com/mynaparrot/plugNmeet-client/commit/0fa316249740d33c4426c27136fb3274c8b28bc4))
* improve connection flow ([c7e7420](https://github.com/mynaparrot/plugNmeet-client/commit/c7e742054fae45c70ada06ec138f9b70d06ad89c))
* make link clickable in chat + few animation ([be1dadd](https://github.com/mynaparrot/plugNmeet-client/commit/be1daddad9e3e7bc001f9b83e6755d3f9ddedb0c))
* media sub-menu items ([279a19c](https://github.com/mynaparrot/plugNmeet-client/commit/279a19c7ebaf69abbdea285f59bacad5df96ab0d))
* menu active color and Active speaker overlap ([0307f4e](https://github.com/mynaparrot/plugNmeet-client/commit/0307f4ee2a2df3ef6ae07da250a72e078177c646))
* modal overlap and f-menu hide ([019c03a](https://github.com/mynaparrot/plugNmeet-client/commit/019c03afe00f528f36fde50694372fee3f52c2c1))
* new Crowdin updates ([2322f1e](https://github.com/mynaparrot/plugNmeet-client/commit/2322f1ec1abd5d4f5388a46ba7de03fbc36fdc77))
* new Crowdin updates ([9e5fe18](https://github.com/mynaparrot/plugNmeet-client/commit/9e5fe18ca2f697be195095080e1a04ff06c513e7))
* new Crowdin updates ([6efc98d](https://github.com/mynaparrot/plugNmeet-client/commit/6efc98d49a9d4706e7b7408ab038e663a8ac3a84))
* new Crowdin updates ([a33f636](https://github.com/mynaparrot/plugNmeet-client/commit/a33f63658aa78ca505e5de8f81080bd78244b1e0))
* new Crowdin updates ([36d16ee](https://github.com/mynaparrot/plugNmeet-client/commit/36d16eeed3e16e91d0d78f6ccd029408eeec7ae1))
* open modal after end sharing ([5045d0a](https://github.com/mynaparrot/plugNmeet-client/commit/5045d0ac050874fe8d34844ccf88f612d066b4a6))
* pagination wasn't navigating to the next page ([8c7bf86](https://github.com/mynaparrot/plugNmeet-client/commit/8c7bf86e8539a247f60ebcc6da8050fc92cce77e))
* pin view logic ([84e0f0b](https://github.com/mynaparrot/plugNmeet-client/commit/84e0f0b54a2bc330b70c51f542802949b91031c3))
* **poll:** for not running poll defaultOpen value should be false for `Disclosure` ([1233487](https://github.com/mynaparrot/plugNmeet-client/commit/1233487a4644c9dc7ec053a343064155ce00c08f))
* presenter should send a clear whiteboard signal before changing page/file ([6918ec2](https://github.com/mynaparrot/plugNmeet-client/commit/6918ec2291915fd25ab832209768e644ce3dc77e))
* refactor waiting message with title ([e98c56c](https://github.com/mynaparrot/plugNmeet-client/commit/e98c56cb721f4647edd0f8ff04d6e05712e5be1a))
* removed extra comma at the end. ([238d296](https://github.com/mynaparrot/plugNmeet-client/commit/238d296cdceb80bdf1ce937536c41883da5d9985))
* replaced config object with new structure ([c052145](https://github.com/mynaparrot/plugNmeet-client/commit/c052145433249744a376d5924af7d3fb7798c5b0))
* rollback as not working with `react-player` ([005f8ba](https://github.com/mynaparrot/plugNmeet-client/commit/005f8ba81c634ab62f24909cbd14d2ba801ea288))
* screenHeight updated ([b80209c](https://github.com/mynaparrot/plugNmeet-client/commit/b80209cfcae659da5105f37d60660711393d8a76))
* the stream wasn't clear properly ([8f88026](https://github.com/mynaparrot/plugNmeet-client/commit/8f880262fe963e7990ef235b971df745f3f8ffe0))
* use `once` method ([7ba9bb1](https://github.com/mynaparrot/plugNmeet-client/commit/7ba9bb138dc440f355f3d32400b8b46084adc424))
* use `set` to prevent duplicate class ([5148f1b](https://github.com/mynaparrot/plugNmeet-client/commit/5148f1b7b0761bf4022540151a5feab8e18683ce))
* use Client Customization ([20655d9](https://github.com/mynaparrot/plugNmeet-client/commit/20655d911c2d4fa557f4a919254f24101bdcd72f))
* use correct reference ([3b3add6](https://github.com/mynaparrot/plugNmeet-client/commit/3b3add620cb0ce8c11b50f2286d2d2394f25192f))
* use helper method to better manage ([bdcde0f](https://github.com/mynaparrot/plugNmeet-client/commit/bdcde0f49b4ec30e5a8107d89e3ac32b702f300a))
* use new config to get `serverUrl` ([242f029](https://github.com/mynaparrot/plugNmeet-client/commit/242f029cffd0036247d99f8fac94c6615ebef3ad))
* use screen width to determine device type ([f49525d](https://github.com/mynaparrot/plugNmeet-client/commit/f49525d5dfaff22ae8631b31a32bf8df6d84bdc7))
* **whiteboard:** better use `useRef` ([0f35395](https://github.com/mynaparrot/plugNmeet-client/commit/0f353957f9022bd1d1808131ed468ad0ab0a3d2c))
* **whiteboard:** bug around canEdit logic, now more clear and replaced with `hashElementsVersion` ([c825f42](https://github.com/mynaparrot/plugNmeet-client/commit/c825f422f8381bf4561e28d22e142aaf441243a5))
* **whiteboard:** handle donor data more efficiently ([963be75](https://github.com/mynaparrot/plugNmeet-client/commit/963be75fc11c7a02fc9bd0741b025145f8d3b800))
* **whiteboard:** preloaded file wasn't working ([d3bcd90](https://github.com/mynaparrot/plugNmeet-client/commit/d3bcd90ac4b7e553a9c78324fc066bb5749dc7c9))

## [1.7.2](https://github.com/mynaparrot/plugNmeet-client/compare/v1.7.1...v1.7.2) (2025-06-27)


### Bug Fixes

* bump proto ([7a41f40](https://github.com/mynaparrot/plugNmeet-client/commit/7a41f40326370623bb10e9c372c1abda152664ce))

## [1.7.1](https://github.com/mynaparrot/plugNmeet-client/compare/v1.7.0...v1.7.1) (2025-04-10)


### Bug Fixes

* deps update ([d92aae7](https://github.com/mynaparrot/plugNmeet-client/commit/d92aae7a13c029e6f72a88ce53a7d6842d69b977))
* deps update ([c2b717e](https://github.com/mynaparrot/plugNmeet-client/commit/c2b717e45950308d7fb794b406a78781524cf30f))

## [1.7.0](https://github.com/mynaparrot/plugNmeet-client/compare/v1.6.10...v1.7.0) (2025-02-04)


### Features

* the ability to adjust the webcam's positioning according to the active speaker ([c6742cb](https://github.com/mynaparrot/plugNmeet-client/commit/c6742cbd5a372fca685f95dc2731fe9c273091a9))


### Bug Fixes

* **ci:** added beta release ([bc98ba9](https://github.com/mynaparrot/plugNmeet-client/commit/bc98ba92c7b8fc75414b79dd8f2f2b962607057c))
* **ci:** bump beta version ([dcd203b](https://github.com/mynaparrot/plugNmeet-client/commit/dcd203b8179604af08de8ae80453aadba9c2d925))
* **ci:** removed rebase again ([5e0e173](https://github.com/mynaparrot/plugNmeet-client/commit/5e0e1730443b80dd5488df0423ed73b6e6aedef1))
* **ci:** To rebase again ([79e1b93](https://github.com/mynaparrot/plugNmeet-client/commit/79e1b935e897b572919ab215693427655b1dca3f))
* dependencies upgrade ([2e55ff9](https://github.com/mynaparrot/plugNmeet-client/commit/2e55ff9e9b331e8f8b231b453442076245852f7b))
* deps update ([dd47326](https://github.com/mynaparrot/plugNmeet-client/commit/dd4732611a62b9575b45dcf77a889362a0c3e85f))
* **deps:** update dependency plugnmeet-protocol-js to v1.0.8 ([d8d170c](https://github.com/mynaparrot/plugNmeet-client/commit/d8d170c640a1c057e21b5cc59a5974f2b4649891))
* new Crowdin updates ([#853](https://github.com/mynaparrot/plugNmeet-client/issues/853)) ([1702fd6](https://github.com/mynaparrot/plugNmeet-client/commit/1702fd6bcd8fe9ab69d5cc164bdfb0c67b1a6c55))
* should not ask notification permission for recorder ([b33f6c2](https://github.com/mynaparrot/plugNmeet-client/commit/b33f6c2dc104e4f000eefc9cf976fae7f89d381d))

## [1.6.10](https://github.com/mynaparrot/plugNmeet-client/compare/v1.6.9...v1.6.10) (2024-12-20)


### Bug Fixes

* **bug:** Ingress was not working in the new Nats solution. Ref: https://github.com/mynaparrot/plugNmeet-server/discussions/611 ([f3b8374](https://github.com/mynaparrot/plugNmeet-client/commit/f3b8374721e082f36ddd8f73c2636e14b7553079))
* data message was sending to wrong user ([db628e4](https://github.com/mynaparrot/plugNmeet-client/commit/db628e4f837c7473d3b0330b633a178cf53a5f77))
* **deps:** dependencies upgrade ([6ce82ba](https://github.com/mynaparrot/plugNmeet-client/commit/6ce82bada17f352fb1c633072fe444924aa98066))
* **deps:** deps update ([ef77b9d](https://github.com/mynaparrot/plugNmeet-client/commit/ef77b9db2e7d993e9dee2594ad42b63a649c29ab))
* **deps:** update dependency i18next-browser-languagedetector to v8.0.2 ([955721d](https://github.com/mynaparrot/plugNmeet-client/commit/955721d0e8d83d92d6787b432ca05b2c31796595))
* **deps:** update dependency plugnmeet-protocol-js to v1.0.7-rc.11 ([7ee4999](https://github.com/mynaparrot/plugNmeet-client/commit/7ee4999bb6418a142a81bde4cf0b14c832111c9b))
* **feat:** use `Notification` API to notify when the current tab is not visible. ([62b8e43](https://github.com/mynaparrot/plugNmeet-client/commit/62b8e436525a61f58e85db639aeb7a19ac27c750))

## [1.6.9](https://github.com/mynaparrot/plugNmeet-client/compare/v1.6.8...v1.6.9) (2024-12-07)


### Bug Fixes

* **deps:** bump protocol ([3e9bbfd](https://github.com/mynaparrot/plugNmeet-client/commit/3e9bbfdf9f1030c4550189880ca6dfb60c530de5))
* **deps:** update dependencies ([0108802](https://github.com/mynaparrot/plugNmeet-client/commit/010880208a473c32844c28b769647bdf236711f1))
* set default value for ref ([9019f35](https://github.com/mynaparrot/plugNmeet-client/commit/9019f35a05ac9f0b9459eb073db629732bb46d7f))

## [1.6.8](https://github.com/mynaparrot/plugNmeet-client/compare/v1.6.7...v1.6.8) (2024-11-25)


### Bug Fixes

* **deps:** dependencies update ([2922538](https://github.com/mynaparrot/plugNmeet-client/commit/2922538edcfad8a9925600f39d45d540d5df17ec))
* **deps:** update dependencies ([d7f0a5e](https://github.com/mynaparrot/plugNmeet-client/commit/d7f0a5e87048e901b77dede9cbde9d969480f698))
* **deps:** update dependency @nats-io/jetstream to v3.0.0-23 ([7eb4e92](https://github.com/mynaparrot/plugNmeet-client/commit/7eb4e92d337d44dff7aef6d8b90ef9375672db58))
* **deps:** update dependency @nats-io/jetstream to v3.0.0-27 ([fd8bae6](https://github.com/mynaparrot/plugNmeet-client/commit/fd8bae6dabadbdd74a6fcf955191cbdd537ec3fa))
* **deps:** update dependency @nats-io/nats-core to v3.0.0-35 ([7af7e11](https://github.com/mynaparrot/plugNmeet-client/commit/7af7e11c4bd498152fca8cc05dac4c0dbf86285f))
* **locale:** added `한국어` ([b472966](https://github.com/mynaparrot/plugNmeet-client/commit/b472966d232fb548a679c09335d602a0fb679ff6))

## [1.6.7](https://github.com/mynaparrot/plugNmeet-client/compare/v1.6.6...v1.6.7) (2024-11-04)


### Bug Fixes

* missed to add languages ([1ffce62](https://github.com/mynaparrot/plugNmeet-client/commit/1ffce626486b0752f7a3dfeb640a89e6e5a27f65))
* typo ([b8103ce](https://github.com/mynaparrot/plugNmeet-client/commit/b8103cef8b67d780f2002be900e14712256eeda7))
* typo ([96cbcc3](https://github.com/mynaparrot/plugNmeet-client/commit/96cbcc3d7228ca9b71a3ae004409650b4adf0f23))

## [1.6.6](https://github.com/mynaparrot/plugNmeet-client/compare/v1.6.5...v1.6.6) (2024-11-03)


### Bug Fixes

* upload error ([ce262e0](https://github.com/mynaparrot/plugNmeet-client/commit/ce262e02f01a491bd399f4b988243bfed7cb0229))

## [1.6.5](https://github.com/mynaparrot/plugNmeet-client/compare/v1.6.4...v1.6.5) (2024-11-03)


### Bug Fixes

* new Crowdin updates ([#783](https://github.com/mynaparrot/plugNmeet-client/issues/783)) ([d80df3e](https://github.com/mynaparrot/plugNmeet-client/commit/d80df3e7df427ccfcb108d9b2a9e9d84d3c6c0ed))
* release-please-action ([2f58b73](https://github.com/mynaparrot/plugNmeet-client/commit/2f58b73483eafea72ac9edaf50e16372ac0158cb))
