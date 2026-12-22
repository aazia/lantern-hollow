// Lantern Hollow: boot. Loads the models, builds the world module by module in the original order (the world
// comes from one seeded random stream, so order is behaviour), then runs the loop. ?shot exposes test hooks.
import { lookHour, now as lookNow, setLookHour, updDaylight } from './render/daylight.ts';
import { exportState } from './ui/exportData.ts';
import { deleteState } from './ui/accountDelete.ts';
import * as THREE_ from 'three';
import { initDom1, intro } from './ui/dom.ts';
import { initModels1, loadModels } from './world/models.ts';
import { initTerrain1, T, clamp, V, rx, rw, WY, SX, H, COMM, STALLS, DANCE, PLAZA } from './world/terrain.ts';
import {
  initRenderer1,
  renderer,
  LI,
  rtMain,
  rtRay,
  rtRefl,
  blurs,
  MOONDIR,
  scene,
  fog,
  camera,
  uT,
  uS,
} from './render/renderer.ts';
import { initSky1, sky } from './world/sky.ts';
import { ghostView, setGhost, updGhost } from './render/ghost-post.ts';
import { flattenState, initMaterials1, thinable, updFlatten } from './render/materials.ts';
import { layoutPrint } from './debug/layout.ts';
import { initGround1 } from './world/ground.ts';
import { initWater1, texM, water } from './world/water.ts';
import { initTextures1 } from './render/textures.ts';
import {
  giantHeights,
  giantMoves,
  giantOverhangs,
  giantShrinks,
  initMushrooms1,
  shroomTops,
} from './world/mushrooms.ts';
import { initTrees1, trees, roots } from './world/trees.ts';
import { initPlants1 } from './world/plants.ts';
import { initFlowers1 } from './world/flowers.ts';
import { initRiverPlants1 } from './world/riverPlants.ts';
import { initFungiSpots1 } from './world/fungi.ts';
import { initGlade1 } from './world/glade.ts';
import { initBoard1 } from './world/board.ts';
import { initLandmarks1, loadLandmarks, updLandmarks } from './world/landmarks.ts';
import { eventSetsState, initEventSets1, loadEventProps, updEventSets } from './world/eventSets.ts';
import { initVeil, veilState } from './world/veil.ts';
import { initPathGlow1 } from './world/pathGlow.ts';
import { bridgesState, initBridges1, loadBridges, setBridgeState } from './world/bridges.ts';
import { initOpenTrails1 } from './world/openTrails.ts';
import { initVillage1 } from './world/village.ts';
import { initParticles1, dynN, DA } from './world/particles.ts';
import { goblins, initGoblins1 } from './npc/goblins.ts';
import { initFairies1, updFairies } from './npc/fairies.ts';
import { faes, initFae1 } from './npc/fae.ts';
import { initRiverLife1, updSplash } from './world/riverLife.ts';
import { initFauna1, updSmall } from './world/fauna.ts';
import { initLights1, pool, poolA, assignLights } from './render/lights.ts';
import { initPost1, brightM, blurM, rayM, compM, pass } from './render/post.ts';
import { collidersData, initPlayer1, P, U } from './player/player.ts';
import {
  advanceMove,
  eyeClearState,
  moveState,
  placeLandCamera,
  resetMoveView,
  viewAt,
} from './player/move.ts';
import { ctl } from './player/keys.ts';
import { initTuning } from './ui/tuning.ts';
import { CONFIG } from './config.ts';
import { initInput1 } from './player/input.ts';
import { setHud } from './ui/hud.ts';
import { updActions } from './ui/actions.ts';
import { initReport, reportDone, reportRefused, reportState } from './ui/report.ts';
import { notesShown } from './ui/notes.ts';
import { initSurvival, survivalState } from './ui/survival.ts';
import { campsState, insidesDraws, updCamps } from './player/camps.ts';
import { tentFrogsState } from './world/tentFrog.ts';
import { memorialsState, updMemorials } from './world/memorials.ts';
import { pitchState, spotProblem, updPitch } from './ui/pitch.ts';
import { forumState, initForum, updForum } from './ui/forum.ts';
import { dealState, updDeal } from './ui/deal.ts';
import { ghostState } from './ui/ghost.ts';
import { hideSelf, setView, viewState } from './player/view.ts';
import { fungiAt, fungiState } from './player/fungi.ts';
import { chessState, updChess } from './ui/chess/play.ts';
import { chess3dState, chessCamera, initChess3d, squareOnScreen, updChess3d } from './ui/chess/scene.ts';
import { bugContext, bugState, initBug } from './ui/bug.ts';
import { boardState } from './ui/chess/board.ts';
import { livesState } from './ui/lives.ts';
import { adultsState } from './ui/adults.ts';
import { finalState } from './ui/final.ts';
import { relationshipsState } from './ui/admin-relationships.ts';
import { opsState } from './ui/admin-ops.ts';
import { updWild, wildState } from './npc/wild.ts';
import { bagNow, initInventory, setInventory, setJournal, showBar } from './ui/inventory.ts';
import { initFullscreen } from './ui/fullscreen.ts';
import { initSettings } from './ui/settings.ts';
import { initVoice, updVoice, voice } from './ui/voice.ts';
import { cursorFxState, initCursorFx } from './ui/cursorFx.ts';
import { cursorEdgeState } from './ui/cursors.ts';
import { fakeConnection, feed, initOnline, sentState, updOnline } from './player/online.ts';
import { setTownHour, townsfolkState, updTownsfolk } from './npc/townsfolk.ts';
import { overheardQueue, updOverheard } from './npc/overheard.ts';
import { initJournal, journalState, updJournal } from './ui/journal.ts';
import { updClock, clockState } from './ui/clock.ts';
import { lessonState } from './ui/lesson.ts';
import { mapState, setMapBridge, setMapCaves, updMap } from './ui/map.ts';
import { applyLook, initLook, lookState, reduced, resetLook } from './player/look.ts';
import { talkState } from './ui/talk.ts';
import { bubbleTexts, updBubbles } from './ui/bubbles.ts';
import { effectLookState, settlerScale, updEffectLook } from './player/effectLook.ts';
import { ghostsState, settlersState, updOthers } from './player/others.ts';
import { creationResult, creationState, openCreation, setSurpriseSeed } from './ui/creation/flow.ts';
import { firstSettlerState } from './ui/firstSettler.ts';
import { noticesState, showNotices } from './ui/notices.ts';
import { initAudio1 } from './audio/audio.ts';
import { initQuality1, setQuality } from './render/quality.ts';
import { initIntro1, start } from './ui/intro.ts';
import { arrivalState, initArrival, updArrival } from './ui/arrival.ts';
import { frogState, initFrog, updFrogCard } from './ui/frog.ts';
import { frogHops } from './npc/frog.ts';
import { frogPos } from './npc/frog.ts';
import { initAnim1, tmpV } from './npc/anim.ts';
import { initReef1, uwH } from './world/reef.ts';
import { updGoblins } from './npc/goblinUpdate.ts';
import { updFae } from './npc/faeUpdate.ts';
import { updTag } from './npc/tag.ts';
import { people, updDialogue } from './ui/dialogue.ts';
import { reef } from './player/dive.ts';
import { G } from './state.ts';

window.THREE = THREE_;
// colours in this file are converted by hand (C() = sRGB hex to linear); keep the engine from converting twice
THREE_.ColorManagement.enabled = false;

let vc: THREE_.PerspectiveCamera,
  clip: THREE_.Plane,
  fw: THREE_.Vector3,
  up: THREE_.Vector3,
  bias: THREE_.Matrix4,
  last: number;
/** One frame. `draw = false` (tests only) advances the game without rendering; SwiftShader in CI draws slowly. */
function step(dt: number, draw = true): void {
  uT.value += dt;
  const t = uT.value;
  G.frame++;
  updOthers(dt);
  updVoice(performance.now());
  updEffectLook(dt);
  updTownsfolk(dt);
  updWild(dt);
  updOverheard(dt);
  updPitch();
  updForum();
  updDeal();
  updMap(dt);
  updClock(dt);
  updJournal(dt);
  updBubbles(dt); // every mode: underwater they hide instead of hanging on screen
  updDaylight(); // the look for the hour, before anything is drawn (also on frames the tests step without drawing)
  updGhost(dt, camera.aspect); // the ghost look fades in and out even on frames that aren't drawn
  // the player moves in fixed steps of core time (src/core/move.ts); the camera is drawn between the last two
  const moving = G.mode === 'uw' || G.started;
  const view = moving ? viewAt(advanceMove(dt)) : null;
  if (G.mode === 'uw') {
    const v = view ?? viewAt(1);
    camera.position.set(v.x, v.y + Math.sin(t * 0.8) * 0.08, v.z);
    resetLook();
    hideSelf();
    camera.rotation.set(v.pitch, v.yaw, Math.sin(t * 0.5) * 0.02);
    camera.updateMatrixWorld();
    const uw = G.UW;
    if (!uw) throw new Error('underwater before the reef world was built');
    uw.update(dt, t);
    updTag(dt);
    updActions();
    if (draw) {
      renderer.setRenderTarget(rtMain);
      renderer.render(uw.S, camera);
    }
    compM.uniforms.uUW.value = 1;
  } else {
    if (view) placeLandCamera(view, dt);
    else {
      camera.position.set(P.x + Math.sin(t * 0.15) * 0.4, P.y + CONFIG.camera.eye + 0.1, P.z);
      G.yaw += Math.sin(t * 0.2) * 0.0006 * (dt * 60); // the intro's slow drift, the same at any frame rate
    }
    applyLook(dt, view ?? undefined);
    // at a chess board in a 3D view, the view is the board's (src/ui/chess/scene.ts)
    const cv = G.started ? chessCamera() : null;
    if (cv) {
      camera.position.copy(cv.pos);
      camera.lookAt(cv.look);
    }
    updFlatten(dt, reduced());
    camera.updateMatrixWorld();
    G.dk = 0;
    updGoblins(dt, t);
    updFairies(dt, t);
    updFae(dt, t);
    updLandmarks(t);
    updEventSets();
    updSplash(dt);
    updSmall(dt, t);
    updCamps(camera, dt);
    updMemorials(dt);
    for (let i = G.dk; i < dynN; i++) DA.aS.setX(i, 0);
    DA.position.needsUpdate = DA.aC.needsUpdate = DA.aS.needsUpdate = true;
    if (G.started) {
      updTag(dt);
      updDialogue();
      updActions();
      updArrival();
      updFrogCard();
    }
    updChess3d(camera, dt); // the boards' pieces and their detail by distance, after the camera moved
    if (G.frame % 15 === 1) assignLights();
    pool.forEach((L, i) => {
      const a = poolA[i];
      if (!a) {
        L.intensity = 0;
        return;
      }
      L.position.copy(a.p);
      L.distance = a.r;
      L.intensity = a.i * LI * lookNow.lamps;
      L.color.copy(a.c);
    });
    const cp = camera.position;
    fw.set(0, 0, -1).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    vc.position.set(cp.x, 2 * WY - cp.y, cp.z);
    vc.up.set(up.x, -up.y, up.z);
    vc.lookAt(cp.x + fw.x, 2 * WY - (cp.y + fw.y), cp.z + fw.z);
    vc.updateMatrixWorld();
    vc.projectionMatrix.copy(camera.projectionMatrix);
    texM.copy(bias).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    if (draw && (G.frame % (G.Q === 'high' ? 2 : 3) === 0 || G.frame < 3)) {
      water.visible = false;
      sky.position.copy(vc.position);
      renderer.clippingPlanes = [clip];
      uS.value *= 0.5;
      renderer.setRenderTarget(rtRefl);
      renderer.render(scene, vc);
      uS.value *= 2;
      renderer.clippingPlanes = [];
      water.visible = true;
    }
    sky.position.copy(cp);
    if (draw) {
      renderer.setRenderTarget(rtMain);
      renderer.render(scene, camera);
    }
    compM.uniforms.uUW.value = 0;
  }
  if (!draw) return;
  // look values from the tuning panel (same numbers unless changed there)
  fog.density = lookNow.fogDensity;
  compM.uniforms.uE.value = lookNow.exposure;
  compM.uniforms.uB.value = lookNow.bloom;
  brightM.uniforms.uTh.value = lookNow.bloomThreshold;
  brightM.uniforms.t.value = rtMain.texture;
  pass(brightM, blurs[0][0]);
  blurs.forEach((p, i) => {
    const src = (blurs[i - 1] ?? blurs[0])[0];
    blurM.uniforms.t.value = src.texture;
    blurM.uniforms.dir.value.set(1 / p[1].width, 0);
    pass(blurM, p[1]);
    blurM.uniforms.t.value = p[1].texture;
    blurM.uniforms.dir.value.set(0, 1 / p[0].height);
    pass(blurM, p[0]);
  });
  {
    const mp = tmpV.copy(camera.position).addScaledVector(MOONDIR, 500).project(camera);
    const front = mp.z < 1 && G.mode !== 'uw';
    rayM.uniforms.uM.value.set(mp.x * 0.5 + 0.5, mp.y * 0.5 + 0.5);
    rayM.uniforms.uOn.value =
      front && G.Q === 'high' ? clamp(lookNow.godRays - Math.hypot(mp.x, mp.y) * 0.6, 0, 1) : 0;
    pass(rayM, rtRay);
  }
  pass(compM, null);
}
function loop(now: number): void {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (G.ui === 'creation') return; // the world waits behind settler creation (it has its own small preview)
  step(dt);
  updOnline(now);
  updChess();
}
function initMain2() {
  // loop
  vc = new T.PerspectiveCamera();
  clip = new T.Plane(V(0, 1, 0), -WY + 0.02);
  fw = new T.Vector3();
  up = new T.Vector3();
  bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  last = performance.now();
  G.frame = 0;
  setQuality(G.Q, false);
  // test hooks: ?shot freezes the clock so frames can be stepped one at a time
  if (location.search.includes('shot')) {
    G.started = true;
    intro.classList.add('off');
    showBar();
    window.__h = {
      step,
      P,
      U,
      /** The ghost look on screen: set it (on, how far back 0–1) or just read it. */
      ghostLook: (on?: boolean, back = 0) => {
        if (on !== undefined) setGhost(on, back);
        return ghostView();
      },
      set: (x: number, z: number, yw: number, pt: number) => {
        P.x = x;
        P.z = z;
        P.y = H(x, z);
        G.yaw = yw;
        G.pitch = pt;
        resetMoveView();
      },
      dive: () => {
        reef();
        G.mode = 'uw';
        U.x = 0;
        U.y = 9;
        U.z = 62;
        G.yaw = 0;
        G.pitch = -0.12;
        resetMoveView();
      },
      uwSet: (x: number, y: number, z: number, yw: number, pt: number) => {
        U.x = x;
        U.y = y;
        U.z = z;
        G.yaw = yw;
        G.pitch = pt;
        resetMoveView();
      },
      pts: { DANCE, COMM, STALLS, PLAZA, SX },
      rx,
      rw,
      H,
      mode: () => G.mode,
      ui: () => G.ui,
      setInventory,
      setJournal,
      fx: cursorFxState,
      cursorEdge: cursorEdgeState,
      /** A fingerprint of the world as built (tests/e2e/layout.spec.mjs). */
      layout: layoutPrint,
      /** The world's colliders as data (content/world/colliders.json is generated from this). */
      colliders: collidersData,
      /** Where things grow, for tools/world/fungi-spots.ts: giant caps, tree trunks and their surface roots
       * (sampled along each root), and the reef floor's height at given points. Read-only. */
      fungiWorld: (
        reefAt: [number, number][] = [],
        rays: [number, number, number, number, number][] = [],
      ) => ({
        /** Where each level ray [x, y, z, dx, dz] first meets a solid, unmerged-by-instancing mesh (bark, stems):
         * [x, y, z] or null. Grass, flowers and the like are instanced, so they are skipped. */
        hits: rays.map(([x, y, z, dx, dz]) => {
          const rc = new THREE_.Raycaster(
            new THREE_.Vector3(x, y, z),
            new THREE_.Vector3(dx, 0, dz).normalize(),
            0,
            12,
          );
          const h = rc
            .intersectObject(scene, true)
            .find(
              (i) => !(i.object as THREE_.InstancedMesh).isInstancedMesh && (i.object as THREE_.Mesh).isMesh,
            );
          return h ? [h.point.x, h.point.y, h.point.z] : null;
        }),
        caps: shroomTops.map((t) => ({ x: t.p.x, y: t.p.y, z: t.p.z, r: t.r })),
        trees: trees.map((t) => ({ x: t.x, z: t.z, y: t.y, r: t.r })),
        roots: roots.map((r) => ({
          pts: r.curve.getSpacedPoints(16).map((v) => [v.x, v.y, v.z]),
          r0: r.r0,
          r1: r.r1,
        })),
        reef: reefAt.map(([x, z]) => [x, z, uwH(x, z)]),
      }),
      /** Feed a server message to the game, as if it had arrived (tests run without a server). */
      net: feed,
      fakeOnline: fakeConnection,
      /** Send your pose now (shot mode has no real-time loop to send it). */
      pushMove: () => updOnline(performance.now()),
      sent: sentState,
      eyeClear: eyeClearState,
      townsfolk: townsfolkState,
      goblins: () =>
        goblins.map((b) => ({
          x: b.g.position.x,
          z: b.g.position.z,
          act: b.act ?? null,
          walk: b.walk === true,
        })),
      faes: () => faes.map((f) => f.role),
      /** The server's creatures near you (src/npc/wild.ts). */
      wild: wildState,
      /** Pretend it is this hour in New York (null: the real clock), for NPCs' evening habits. */
      townHour: setTownHour,
      /** Hold the look at this New York hour (null: follow the clock; ?hour= and ?shot start fixed). */
      lookHour: (h?: number | null) => {
        if (h !== undefined) setLookHour(h);
        return lookHour();
      },
      /** The Forum panel (src/ui/forum.ts). */
      forum: forumState,
      /** The deal card and the journal's Promises (src/ui/deal.ts). */
      deal: dealState,
      /** The view (src/player/view.ts): high, over the shoulder or first person, the boom's length, whether your body shows. */
      view: (v?: 'high' | 'third' | 'first') => {
        if (v) setView(v);
        return viewState();
      },
      /** Being a ghost (src/ui/ghost.ts). */
      ghost: ghostState,
      fungi: fungiState,
      fungiAt,
      chess: chessState,
      chess3d: chess3dState,
      chessSquare: (id: 'heartwood' | 'bone', sq: string) => squareOnScreen(id, sq, camera),
      notices: noticesState,
      firstSettler: firstSettlerState,
      arrival: arrivalState,
      frog: frogState,
      frogHops,
      exportData: exportState,
      deleteAccount: deleteState,
      frogAt: frogPos,
      bug: bugState,
      /** What a bug report would say about the game now (the journal test checks no draft is in it). */
      bugContext,
      board: boardState,
      lives: livesState,
      adults: adultsState,
      /** Final death and beginning again (src/ui/final.ts). */
      final: finalState,
      ghosts: ghostsState,
      /** Azia's relationship panel (src/ui/admin-relationships.ts). */
      relationships: relationshipsState,
      ops: opsState,
      /** Camps drawn from the server, and choosing a tent spot (src/player/camps.ts, src/ui/pitch.ts). */
      camps: campsState,
      insidesDraws,
      /** The tent frogs alive (src/world/tentFrog.ts). */
      tentFrogs: tentFrogsState,
      /** Memorial trees standing in the world (src/world/memorials.ts). */
      memorialTrees: memorialsState,
      bridges: bridgesState,
      setBridgeState,
      tentPitch: pitchState,
      spotProblem,
      /** The report menu and box (src/ui/report.ts); what the server would answer, until it can. */
      report: reportState,
      reportDone,
      reportRefused,
      /** The short notes on screen (src/ui/notes.ts). */
      notes: notesShown,
      /** The stomach, its cue strength and the notes on screen (src/ui/survival.ts). */
      survival: survivalState,
      /** What you carry (the server's last `inventory`). */
      bag: bagNow,
      /** Overheard NPC–NPC lines still waiting for their moment (src/npc/overheard.ts). */
      overheard: overheardQueue,
      talk: talkState,
      map: mapState,
      effectLook: effectLookState,
      /** The voice controller, and a way to put fake deps in (no microphone, no media server). */
      voice,
      settlerScale,
      clock: clockState,
      lesson: lessonState,
      /** The journal (never a draft's words): its state, and the server's messages until J1's schema is on main. */
      journal: { state: journalState },
      mapBridge: setMapBridge,
      mapCaves: setMapCaves,
      look: lookState,
      flatten: flattenState,
      bubbles: bubbleTexts,
      settlers: settlersState,
      creation: { state: creationState, result: creationResult, seed: setSurpriseSeed },
      /** Show the intro card again, so a test can press the real start button (a user gesture). */
      intro: () => {
        G.started = false;
        intro.classList.remove('off');
      },
      ctl: () => ({ ...ctl.state }),
      people: () => people().map((w) => ({ x: w.pos.x, z: w.pos.z, kind: w.kind, name: w.name })),
      yaw: () => G.yaw,
      /** The movement core's own state (src/core/move.ts): turning speed, dive cool-down, a dive in progress. */
      move: moveState,
      pitch: () => G.pitch,
      scene,
      camera,
      renderer,
      rtMain,
      rtRefl,
      vc,
      pool,
      pass,
      M: { brightM, blurM, rayM, compM },
      rt: { blurs, rtRay },
      Q: () => G.Q,
      setQuality,
      thinable,
      /** Batch 1 giants' solid circles shrunk to keep routes clear (the review lists them). */
      giantShrinks: () => giantShrinks,
      /** Every giant's height by location, its zone and its old random height (the review and tests). */
      giantHeights: () => giantHeights,
      giantOverhangs,
      giantMoves: () => giantMoves,
      /** The town project's set dressing (src/world/eventSets.ts): what each gathering shows now. */
      eventSets: eventSetsState,
      /** The veil-lace look (src/world/veil.ts): how far the lace and the hidden things are showing. */
      veil: veilState,
    };
    window.__ready = 1;
  } else requestAnimationFrame(loop);
  setHud();
}
function build() {
  initTerrain1();
  initRenderer1();
  initSky1();
  initMaterials1();
  initGround1();
  initWater1();
  initTextures1();
  initMushrooms1();
  initTrees1();
  initPlants1();
  initFlowers1();
  initRiverPlants1();
  initFungiSpots1();
  initGlade1();
  initLandmarks1();
  initEventSets1();
  initVeil();
  initVillage1();
  initParticles1();
  initGoblins1();
  initFairies1();
  initFae1();
  initRiverLife1();
  initFauna1();
  initBoard1();
  initPathGlow1();
  initBridges1();
  initOpenTrails1(); // after every builder: thin solids by a trail aren't solid
  initLights1();
  initPost1();
  initPlayer1();
  initInput1();
  initAudio1();
  initQuality1();
  initTuning();
  initInventory();
  initForum();
  initReport();
  initSurvival();
  initFullscreen();
  initCursorFx();
  initBug();
  initSettings();
  initVoice();
  initOnline();
  initLook();
  initChess3d(scene);
  // settler creation (accounts.md §17 step 5): online, a welcome with needsSettler opens it (src/ui/firstSettler.ts);
  // ?create opens it locally, with no server
  // creation's "Enter the hollow" steps you straight in: the intro card would only ask the same again
  // online (`as=`), the server's welcome.needsSettler opens it instead, and sends what's made (src/ui/firstSettler.ts)
  const qs = new URLSearchParams(location.search);
  if (qs.has('create') && !qs.has('as')) showNotices(() => openCreation(undefined, { done: () => start() }));
  initIntro1();
  initArrival();
  initFrog();
  initJournal();
  initAnim1();
  initReef1();
  initMain2();
}
initDom1();
initModels1();
Promise.all([loadModels(), loadLandmarks(), loadBridges(), loadEventProps()]).then(([m]) => {
  G.MODELS = m;
  setTimeout(build, 40);
});
