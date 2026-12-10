import {describe,it,expect} from "vitest";
import {meetingActionEvent} from "./meeting-action-event";
describe("meeting uncertain mutation",()=>{it("reuses the same event and denies a different mutation",()=>{let calls=0;const generate=()=>String(++calls);const first=meetingActionEvent(null,"chat:A",generate)!;expect(meetingActionEvent(first,"chat:A",generate)).toEqual(first);expect(meetingActionEvent(first,"chat:B",generate)).toBeNull();expect(calls).toBe(1);expect(meetingActionEvent(null,"chat:B",generate)?.id).toBe("2");});});
