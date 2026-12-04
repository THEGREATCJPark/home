# 예당마을 푸르지오 82㎡ 인테리어 시뮬레이터

동탄 예당마을 푸르지오 82㎡ 타워형 도면을 **좌우반전**(현관이 오른쪽)해서 만든 3D 인테리어 웹앱입니다.
빌드 결과는 단일 HTML 파일(`yedang82.html`)이라 휴대폰·PC 브라우저에서 바로 열립니다.

사이트: https://thegreatcjpark.github.io/home/

## 기능
- **3D / 2D 도면** 전환. 도면에는 철거되는 벽(빨간 점선)·확장 후 새로 세우는 벽(빨간 실선)·가구 배치가 표시됩니다.
- **발코니 확장 전·후** 비교와 구역별 체크(거실·주방·옷방·음악작업방 측면·녹음실 = 확장, 안방 = 비확장).
  확장 시 기존 창과 날개벽은 모두 철거됩니다.
- **빈티지 코지 기본 배치**: 거실(올리브 벨벳 소파·월넛·페르시안 러그), 주방(냉장고장·홈카페장 확장부),
  음악작업방(와이드 모니터·스튜디오 스피커·MIDI, 88건반 피아노, 기타, 흡음 패널),
  녹음실(현관 옆 발코니, 측면까지 확장한 음악작업방 끝의 방음문으로만 출입, 현관 맞은편 창은 가벽으로 메움),
  옷방(오픈 행거장·서랍 아일랜드·창가 화장대, 남향 창 앞은 비움), 안방(킹 침대).
- **소재 바꾸기**: 바닥(강마루·원목마루·타일), 방별 벽지(실크·합지·도장), 문·걸레받이 필름, 주방가구 색.
  텍스처는 절차적으로 생성(나뭇결·이음선·노멀맵·거칠기맵)합니다.
- **가구 편집**: 탭해서 선택 → 끌어서 이동, 회전, 패브릭 변경, 숨기기. 브라우저에 자동 저장.
- **예정 가전**: 시스템에어컨 4대, 세탁건조기, 냉장고장, 식기세척기·로봇청소기장(싱크대 옆) 위치 보기와 합계.
- **실사 제품 가구 모델**: [Amazon Berkeley Objects](https://amazon-berkeley-objects.s3.amazonaws.com/index.html)(ABO)의 실제 제품 3D 모델 27종
  (소파·킹 침대·라운지 체어·원형 커피테이블·월넛 콘솔·식탁·체어·서랍장·협탁·램프·러그·펜던트·거울·화장대 등).
  모델별로 '실사 제품 모델 / 단순 모델(색 변경 가능)'을 고를 수 있고, 로드에 실패하면 단순 모델로 표시됩니다.
- **실사 렌더**: [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer)로 브라우저에서 경로 추적(Cycles와 같은 방식).
- **내보내기**: PNG, GLB(Blender·Unity·Unreal에서 열기).

## 개발
```bash
npm install
npm run build      # → dist/ (index.html + models/)
```
- `src/plan.js` 도면 치수(mm, 원본 도면 좌표) · 벽·개구부·확장 조건
- `src/layout.js` 가구 배치·가전·시점
- `src/arch.js` 벽·창·문·바닥 생성, `src/furn.js` 절차적 가구, `src/tex.js` 절차적 텍스처
- `shot.mjs` 헤드리스 크롬 스크린샷(검증용)

치수는 분양 도면을 읽어 만든 근사치입니다. 시공 전 실측으로 확인하세요.

## 크레딧
- 가구 3D 모델: Amazon Berkeley Objects — © Amazon.com, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  데이터셋 구축: Matthieu Guillaumin, Thomas Dideriksen, Kenan Deng, Himanshu Arora (Amazon.com), Jasmine Collins, Jitendra Malik (UC Berkeley).
  변경 사항: 텍스처를 1024/512px WebP로 축소하고 meshopt로 압축했습니다(`models/`).
- 3D 엔진: three.js, three-gpu-pathtracer (MIT).
