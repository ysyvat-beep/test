import React, { useEffect, useRef, useCallback, useState } from 'react';

const EyeController = ({ onGazeChange, onBlink, onEarChange, onCalibrationComplete }) => {
  const [status, setStatus] = useState("초기화 중...");
  
  // ★ "Long Blink" 감지를 위한 변수들
  const blinkStartTime = useRef(null);
  const hasTriggered = useRef(false);
  const BLINK_EAR_THRESHOLD = 0.25; // 눈 감음 감지 기준 (개인차에 따라 조절 가능)
  const BLINK_DP_THRESHOLD = 800;   // 0.8초 (ms 단위)

  // MediaPipe 및 애니메이션 관리
  const faceMeshRef = useRef(null);
  const animationFrameId = useRef(null);
  const isMounted = useRef(true);

  // 콜백 함수 최신화
  const handleGazeChange = useCallback((data) => {
    if (onGazeChange) onGazeChange(data);
  }, [onGazeChange]);

  const handleBlink = useCallback(() => {
    if (onBlink) onBlink();
  }, [onBlink]);

  const handleEarChange = useCallback((ear) => {
    if (onEarChange) onEarChange(ear);
  }, [onEarChange]);

  // [유틸리티] 스크립트 로더 (public 폴더의 파일을 안전하게 로드)
  const loadScript = (src) => {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve(); 
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = resolve;
      script.onerror = reject;
      document.body.appendChild(script);
    });
  };

  // [유틸리티] EAR(눈 깜빡임 비율) 계산 함수
  const calculateEAR = (landmarks, eyeIndices) => {
    const distance = (p1, p2) => Math.sqrt(
      Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2)
    );
    const v1 = distance(landmarks[eyeIndices[1]], landmarks[eyeIndices[5]]);
    const v2 = distance(landmarks[eyeIndices[2]], landmarks[eyeIndices[4]]);
    const h = distance(landmarks[eyeIndices[0]], landmarks[eyeIndices[3]]);
    return (v1 + v2) / (2.0 * h);
  };

  useEffect(() => {
    isMounted.current = true;

    const initApp = async () => {
      setStatus("GazeCloudAPI 준비 중...");

      // 1. GazeCloudAPI 설정
      if (window.GazeCloudAPI) {
        // [핵심] 보정 완료 시 부모 컴포넌트(App.jsx)에 알림
        window.GazeCloudAPI.OnCalibrationComplete = function() { 
            console.log('Gaze Calibration Complete');
            if (onCalibrationComplete) onCalibrationComplete(); 
        };
        
        window.GazeCloudAPI.OnCamDenied = function() { setStatus("카메라 권한 거부됨"); };
        window.GazeCloudAPI.OnError = function(msg) { console.log('GazeCloud Error: ' + msg); };
        
        // 시선 데이터 수신
        window.GazeCloudAPI.OnResult = function(GazeData) {
          if (GazeData && GazeData.state === 0) {
             handleGazeChange({ x: GazeData.docX, y: GazeData.docY });
          }
        };
      }

      // 2. MediaPipe FaceMesh 로드 (로컬 파일 사용)
      try {
        console.log("로컬 FaceMesh 스크립트 로딩 시작...");
        
        // public/mediapipe/face_mesh/face_mesh.js 로드
        await loadScript('/mediapipe/face_mesh/face_mesh.js');

        if (window.FaceMesh) {
            console.log("FaceMesh 스크립트 로드 성공. 인스턴스 생성 중...");

            const faceMesh = new window.FaceMesh({
                // [핵심] 로컬 폴더 경로 지정 (WASM 파일 등을 여기서 찾음)
                locateFile: (file) => {
                    return `/mediapipe/face_mesh/${file}`;
                }
            });

            faceMesh.setOptions({
                maxNumFaces: 1,
                refineLandmarks: true,
                minDetectionConfidence: 0.5,
                minTrackingConfidence: 0.5
            });

            faceMesh.onResults((results) => {
                if (!results.multiFaceLandmarks || results.multiFaceLandmarks.length === 0) return;
                const landmarks = results.multiFaceLandmarks[0];
                
                const LEFT_EYE = [33, 160, 158, 133, 153, 144];
                const RIGHT_EYE = [362, 385, 387, 263, 373, 380];
                
                const avgEAR = (calculateEAR(landmarks, LEFT_EYE) + calculateEAR(landmarks, RIGHT_EYE)) / 2;
                handleEarChange(avgEAR);

                // ★★★ Long Blink 감지 로직 ★★★
                if (avgEAR < BLINK_EAR_THRESHOLD) {
                    // 눈을 감음
                    if (blinkStartTime.current === null) {
                        blinkStartTime.current = Date.now();
                    } else {
                        // 감고 있는 시간 체크
                        const duration = Date.now() - blinkStartTime.current;
                        if (duration > BLINK_DP_THRESHOLD && !hasTriggered.current) {
                            console.log("Long Blink Detected!");
                            handleBlink(); // 클릭 액션 실행
                            hasTriggered.current = true; // 중복 실행 방지
                        }
                    }
                } else {
                    // 눈을 뜸 -> 초기화
                    blinkStartTime.current = null;
                    hasTriggered.current = false;
                }
            });

            await faceMesh.initialize();
            faceMeshRef.current = faceMesh;
            console.log("FaceMesh 초기화 완료");
        } else {
            throw new Error("window.FaceMesh 객체를 찾을 수 없습니다.");
        }

      } catch (error) {
        console.error("초기화 중 오류:", error);
        setStatus(`오류: ${error.message}`);
      }

      // 3. GazeCloud 시작 (여기서는 시작만 하고, 보정은 App.jsx에서 버튼 눌러서 함)
      /* 주의: 자동 시작을 원치 않으면 이 부분을 주석 처리하고 
         App.jsx에서 StartEyeTracking()을 호출해도 되지만, 
         미리 켜두는 것이 카메라 준비에 유리합니다.
      */
      if(window.GazeCloudAPI) {
          window.GazeCloudAPI.StartEyeTracking();
          setStatus("카메라 시작됨. 준비 완료.");
      }

      // 4. 비디오 연결 루프 (GazeCloud 영상을 MediaPipe로 전달)
      const findVideoAndStartMediaPipe = () => {
        if (!isMounted.current) return;

        const videoElements = document.getElementsByTagName('video');
        let targetVideo = null;

        for (let v of videoElements) {
            // 카메라 스트림이 있고 재생 중인 비디오 찾기
            if (v.srcObject && !v.paused && v.videoWidth > 0) {
                targetVideo = v;
                break;
            }
        }

        if (targetVideo && faceMeshRef.current) {
            const sendToMediaPipe = async () => {
                if (!isMounted.current) return;
                if (faceMeshRef.current && targetVideo && !targetVideo.paused) {
                    try {
                        await faceMeshRef.current.send({ image: targetVideo });
                    } catch (e) {
                         // 프레임 드랍 무시
                    }
                }
                animationFrameId.current = requestAnimationFrame(sendToMediaPipe);
            };
            sendToMediaPipe();
        } else {
            // 못 찾으면 0.5초 뒤 재시도
            setTimeout(findVideoAndStartMediaPipe, 500);
        }
      };

      setTimeout(findVideoAndStartMediaPipe, 2000);
    };

    initApp();

    return () => {
      isMounted.current = false;
      // 컴포넌트가 사라져도 GazeCloud는 계속 켜두는 게 좋을 수 있음 (페이지 이동 시 끊김 방지)
      // 만약 완전히 끄고 싶다면 아래 주석을 해제하세요.
      // if (window.GazeCloudAPI) window.GazeCloudAPI.StopEyeTracking();
      
      if (faceMeshRef.current) faceMeshRef.current.close();
      if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
    };
  }, [handleGazeChange, handleBlink, handleEarChange, onCalibrationComplete]);

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, zIndex: 9999 }}>
      {/* 상태 표시용 (필요 없으면 opacity: 0으로 숨기셔도 됩니다) */}
      <div style={{ background: 'rgba(0,0,0,0.8)', color: 'white', padding: '5px', fontSize: '12px', pointerEvents: 'none' }}>
          Status: {status}
      </div>
    </div>
  );
};

export default EyeController;