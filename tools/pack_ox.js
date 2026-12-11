// 문제은행(bank/quiz-bank.js)에서 OX 문제만 꺼내 src/ox.js(OX_QUIZ)로 만듭니다. 돌발 퀴즈(별똥별·새 쪽지)에 써요.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
eval(fs.readFileSync(path.join(root, 'bank/quiz-bank.js'), 'utf8').replace('const QUIZ_BANK', 'global.QB'));
fs.writeFileSync(path.join(root, 'src/ox.js'), '// tools/pack_ox.js가 만든 파일 (직접 고치지 마세요)\nconst OX_QUIZ = ' + JSON.stringify(QB.ox) + ';\n');
console.log('ox: ' + Object.values(QB.ox).reduce((a, v) => a + v.length, 0) + '문제');
