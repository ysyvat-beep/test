import { copyFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');
const mediapipeSource = join(projectRoot, 'node_modules', '@mediapipe', 'face_mesh');
const mediapipeDest = join(projectRoot, 'public', 'mediapipe', 'face_mesh');

// 디렉토리 생성
if (!existsSync(mediapipeDest)) {
  mkdirSync(mediapipeDest, { recursive: true });
}

// 파일 복사 함수
function copyRecursive(src, dest) {
  if (!existsSync(src)) {
    console.warn(`Source directory does not exist: ${src}`);
    return;
  }

  const entries = readdirSync(src, { withFileTypes: true });
  
  for (const entry of entries) {
    const srcPath = join(src, entry.name);
    const destPath = join(dest, entry.name);
    
    if (entry.isDirectory()) {
      if (!existsSync(destPath)) {
        mkdirSync(destPath, { recursive: true });
      }
      copyRecursive(srcPath, destPath);
    } else {
      copyFileSync(srcPath, destPath);
      console.log(`Copied: ${entry.name}`);
    }
  }
}

// MediaPipe 파일 복사
if (existsSync(mediapipeSource)) {
  console.log('Copying MediaPipe files to public folder...');
  copyRecursive(mediapipeSource, mediapipeDest);
  console.log('MediaPipe files copied successfully!');
} else {
  console.error(`MediaPipe source directory not found: ${mediapipeSource}`);
  console.log('Please run: pnpm install');
}

