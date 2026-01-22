import React, { useState, useEffect } from 'react';
import EyeController from './components/EyeController';
import VirtualKeyboard from './components/VirtualKeyboard';
import './App.css';

// [삭제] import Calibration from './components/Calibration';  <-- 이 줄 삭제!

function App() {
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [currentEAR, setCurrentEAR] = useState(0);
  const [mode, setMode] = useState('calibration'); // 'calibration' | 'main' | 'menu' | 'keyboard'
  const [hoveredElement, setHoveredElement] = useState(null);
  const [typedText, setTypedText] = useState("");

  // ... (menuItems, speak 함수, checkGazeIntersection, isLookingAt 함수 등은 기존과 동일) ...
  const menuItems = [
    { id: 'menu1', label: '목말라요', action: 'speak' },
    { id: 'menu2', label: '자세가 불편해요', action: 'speak' },
    { id: 'menu3', label: '다리가 가려워요', action: 'speak' },
    { id: 'menu4', label: '소리 좀 키워주세요', action: 'speak' },
    { id: 'menu5', label: '감사합니다', action: 'speak' },
    { id: 'menu6', label: '직접 입력', action: 'keyboard' },
  ];
  
  const speak = (text) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ko-KR';
    window.speechSynthesis.speak(utterance);
  };
  
  // ... (isLookingAt, checkGazeIntersection 코드는 이전 답변의 코드 복사해서 사용) ...
  const isLookingAt = (element, coords) => {
    const rect = element.getBoundingClientRect();
    return (
      coords.x >= rect.left &&
      coords.x <= rect.right &&
      coords.y >= rect.top &&
      coords.y <= rect.bottom
    );
  };

  const checkGazeIntersection = () => {
    if (mode === 'main') {
      const btn = document.getElementById('center-btn');
      if (btn && isLookingAt(btn, gaze)) return 'center-btn';
    } else if (mode === 'menu') {
      for (let item of menuItems) {
        const el = document.getElementById(item.id);
        if (el && isLookingAt(el, gaze)) return item.id;
      }
    } else if (mode === 'keyboard') {
      const keys = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ', 'ㅏ', 'ㅑ', 'ㅓ', 'ㅕ', 'ㅗ', 'ㅛ', 'ㅜ', 'ㅠ', 'ㅡ', 'ㅣ', '지우기', '완료'];
      for (let k of keys) {
        const el = document.getElementById(`key-${k}`);
        if (el && isLookingAt(el, gaze)) return `key-${k}`;
      }
    }
    return null;
  };

  useEffect(() => {
    const targetId = checkGazeIntersection();
    setHoveredElement(targetId);
  }, [gaze, mode]);


  // [핵심] 눈 깜빡임 로직
  const handleBlink = () => {
    if (!hoveredElement) return;

    // 1. 보정 시작 버튼을 쳐다보고 깜빡였을 때
    if (mode === 'calibration' && hoveredElement === 'start-calib-btn') {
        if (window.GazeCloudAPI) {
            console.log("보정 시작...");
            window.GazeCloudAPI.StartCalibration();
            // 참고: GazeCloudAPI 보정이 끝나면 아래 onCalibrationComplete가 호출되어 mode가 바뀝니다.
        }
    }
    // 2. 메인 -> 메뉴
    else if (mode === 'main' && hoveredElement === 'center-btn') {
      setMode('menu');
      speak("메뉴가 열렸습니다.");
    }
    // 3. 메뉴 동작
    else if (mode === 'menu') {
      const selectedItem = menuItems.find(item => item.id === hoveredElement);
      if (selectedItem) {
        if (selectedItem.action === 'speak') {
          speak(selectedItem.label);
        } else if (selectedItem.action === 'keyboard') {
          setMode('keyboard');
          speak("글자를 입력해주세요.");
        }
      }
    }
    // 4. 키보드 동작
    else if (mode === 'keyboard') {
        const keyVal = hoveredElement.replace('key-', '');
        if (keyVal === '완료') {
            speak(typedText);
            setTypedText("");
            setMode('menu');
        } else if (keyVal === '지우기') {
            setTypedText(prev => prev.slice(0, -1));
        } else {
            setTypedText(prev => prev + keyVal);
        }
    }
  };

  return (
    <div className="App">
      {/* [핵심 연결] onCalibrationComplete props를 통해 
         GazeCloud 보정이 끝나면 자동으로 'main' 화면으로 전환됩니다.
      */}
      <EyeController 
        onGazeChange={setGaze} 
        onBlink={handleBlink} 
        onEarChange={setCurrentEAR}
        onCalibrationComplete={() => {
            console.log("보정 완료! 메인 화면으로 이동");
            setMode('main');
            speak("보정이 완료되었습니다. 곰돌이를 쳐다보고 눈을 깜빡여보세요.");
        }}
      />
      
      <div className="gaze-point" style={{ left: gaze.x, top: gaze.y, pointerEvents: 'none' }} />

      {/* --- UI 섹션 --- */}

      {/* 1. 보정 대기 화면 */}
      {mode === 'calibration' && (
        <div className="start-screen-layout">
           <h1>시선 추적 보정</h1>
           <p style={{fontSize: '1.2rem', marginBottom: '30px'}}>
             아래 버튼을 응시하고 눈을 깜빡이면 보정이 시작됩니다.<br/>
             화면에 나오는 붉은 점을 눈으로 따라가세요.
           </p>
           
           <button 
             id="start-calib-btn"
             className={hoveredElement === 'start-calib-btn' ? 'hovered' : ''}
             onClick={() => window.GazeCloudAPI && window.GazeCloudAPI.StartCalibration()} // 마우스 클릭도 허용
             style={{ 
                 padding: '20px 40px', 
                 fontSize: '1.5rem', 
                 borderRadius: '15px',
                 border: hoveredElement === 'start-calib-btn' ? '3px solid blue' : '1px solid #ccc',
                 background: hoveredElement === 'start-calib-btn' ? '#e3f2fd' : 'white',
                 cursor: 'pointer'
             }}
           >
             👁️ 보정 시작하기
           </button>
        </div>
      )}

      {/* 2. 메인 화면 (보정 후) */}
      {mode === 'main' && (
        <div className="start-screen-layout">
          <h1 className="top-instruction">곰돌이를 보고 깜빡이세요</h1>
          <button
            id="center-btn"
            className={`circle-btn center ${hoveredElement === 'center-btn' ? 'hovered' : ''}`}
          >
            🐻
            <span className="caption">메뉴 열기</span>
          </button>
        </div>
      )}

      {/* 3. 메뉴 화면 & 4. 키보드 화면은 이전 코드와 동일 ... */}
      {mode === 'menu' && (
        <div className="main-container" style={{flexDirection: 'column'}}>
           <div className="grid-menu-container">
            {menuItems.map((item) => (
              <button
                key={item.id}
                id={item.id}
                className={`grid-btn ${hoveredElement === item.id ? 'hovered' : ''}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button onClick={() => setMode('main')} style={{marginTop:'20px'}}>뒤로가기</button>
        </div>
      )}

      {mode === 'keyboard' && (
         <div className="main-container" style={{flexDirection: 'column'}}>
            <h2>{typedText || "..."}</h2>
            <VirtualKeyboard hoveredKey={hoveredElement} />
            <button onClick={() => setMode('menu')} style={{marginTop:'20px'}}>취소</button>
         </div>
      )}

      <div className="ear-display-box">
        EAR: <strong>{currentEAR.toFixed(2)}</strong>
      </div>
    </div>
  );
}

export default App;