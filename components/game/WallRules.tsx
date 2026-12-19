"use client";
import { Flag, Hammer, Move, Trophy } from "lucide-react";
import { GAMES } from "@/lib/game-catalog";
import type { WallGame } from "@/lib/wall-go";
import { Dialog } from "./Lobby";

export function WallRules({game, close}: {game:WallGame; close:()=>void}) {
  const sequel = game === "wall-go-2";
  return <Dialog title={GAMES[game].name+" 규칙서"} close={close}><div className="rule-text">
    <h3><Move/>말 하나, 벽 하나</h3>
    <p>{sequel
      ? "네모 말은 가로나 세로로 한두 칸 곧게 갑니다. 동그라미 말은 한 칸만 가거나, 첫 칸에서 왼쪽 또는 오른쪽으로 꺾어 한 칸 더 갈 수 있어요. 매 수 다른 칸에 도착해야 합니다."
      : "내 말 하나를 상하좌우로 한 칸 또는 두 칸 옮깁니다. 두 번째 칸에서는 방향을 바꿀 수 있어요. 빈 이웃 칸에 갔다가 되돌아오면 원래 자리에서 벽을 세울 수 있습니다."}</p>
    <p>다른 말이 있는 칸은 지나갈 수 없어요. 내 말과 도착할 칸을 누른 뒤, 그 칸의 네 변 중 점선 하나를 눌러 벽을 세우고 수를 확정하세요. 바깥 테두리는 이미 벽입니다.</p>
    <h3><Flag/>인원별 시작 배치</h3>
    <div className="table-scroll"><table><thead><tr><th>인원</th><th>게임판</th><th>각자의 말</th><th>벽 부수기</th></tr></thead><tbody>
      <tr><th>2인</th><td>7×7</td><td>{sequel?"동그라미 2 + 네모 2":"4개"}</td><td>0회</td></tr>
      <tr><th>3인</th><td>7×7</td><td>{sequel?"동그라미 1 + 네모 1":"2개"}</td><td>1회</td></tr>
      <tr><th>4인</th><td>8×8</td><td>{sequel?"동그라미 1 + 네모 1":"2개"}</td><td>1회</td></tr>
    </tbody></table></div>
    <p>2인은 양쪽의 동그라미 두 개씩이 서로 마주 보는 대각선에 놓여 있고, 나머지 두 개씩을 직접 놓습니다. 3·4인은 모든 말을 직접 놓아요. 첫 말은 선부터 차례대로, 두 번째 말은 반대 순서로 놓고 선부터 이동합니다. 첫 대국의 선은 추첨하고 재대결 때는 다음 사람에게 넘어갑니다.</p>
    <h3><Hammer/>벽을 부수고 지나가기</h3>
    <p>3·4인은 각자 게임 중 한 번, 이동 경로의 벽 하나를 통과하면서 없앨 수 있어요. ‘벽 부수기’를 켜고 말과 도착 칸을 고르세요. 가능한 벽이 두 개라면 부술 벽을 직접 고릅니다. 그 수에도 도착한 칸 옆에 벽 하나를 세워야 합니다.</p>
    <h3><Trophy/>땅의 넓이로 승부</h3>
    <p>서로 다른 사람의 말이 벽으로 모두 분리되면 즉시 끝납니다. 내 말만 있는 구역의 칸을 합산하고, 빈 구역은 0점입니다. 같은 구역에 내 말이 여럿 있어도 한 번만 셉니다. 여러 사람의 말로 꽉 찬 구역에서 아무 말도 나올 수 없으면 각자가 선 칸만 얻어요. 합계가 같으면 가장 큰 단독 구역을 비교하고, 그것도 같으면 공동 순위입니다.</p>
    <details><summary>차례와 시간 제한</summary><p>온라인은 말 배치와 이동 모두 한 차례에 90초입니다. 시간이 지나면 서버가 가능한 수 하나를 대신 둡니다. 벽을 부수지 않는 수를 우선합니다. 가능한 수가 전혀 없는 사람은 건너뛰고 전원 둘 수 없으면 점수를 집계해요. 한 기기에서 번갈아 둘 때는 시간 제한이 없습니다.</p></details>
    <div className="source-note">{sequel?"시즌 3 〈데드 어게인〉":"시즌 2 〈데스룸〉"}의 벽바둑을 바탕으로 했어요. 4인판은 한 사람당 공간을 3인판과 비슷하게 맞춘 친구용 변형입니다.</div>
  </div></Dialog>;
}
