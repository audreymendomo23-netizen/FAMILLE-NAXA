"""Drive a private Android emulator's touchscreen via its host console.
No app network/API calls, product sources, or real device interaction.
"""
import math
import pathlib
import re
import signal
import subprocess
import sys
import time

DIAG = "LOYABLE_MARKET_BACK_INFRA"
TOUCH = "LOYABLE_MARKET_BACK_TOUCH"


def adb(*args):
    result = subprocess.run(["adb", *args], capture_output=True, text=True, check=True, timeout=4)
    if re.search(r"(?m)^KO", result.stdout):
        raise RuntimeError("emulator console rejected event")
    return result.stdout


def screen_axes():
    match = re.search(r"Physical size:\s*(\d+)x(\d+)", adb("shell", "wm", "size"))
    if not match:
        raise RuntimeError("physical screen size unavailable")
    width, height = map(int, match.groups())
    if not (120 <= width <= 8192 and 120 <= height <= 8192):
        raise RuntimeError("invalid physical screen size")
    try:
        devices = re.split(r"(?m)^add device ", adb("shell", "getevent", "-lp"))
    except (subprocess.SubprocessError, RuntimeError):
        devices = []
    candidates = []
    for device in devices:
        axis = lambda k: re.search(r"(?m)\b" + k + r"\s*:[^\r\n]*?min\s+(-?\d+),\s*max\s+(-?\d+)", device)
        xpos, ypos = axis("ABS_MT_POSITION_X"), axis("ABS_MT_POSITION_Y")
        if xpos and ypos and "ABS_MT_SLOT" in device and "BTN_TOUCH" in device:
            xmin, xmax = map(int, xpos.groups())
            ymin, ymax = map(int, ypos.groups())
            if xmax > xmin and ymax > ymin:
                aspect = (xmax - xmin + 1) / (ymax - ymin + 1)
                ratio_delta = abs(math.log(aspect * height / width))
                candidates.append((ratio_delta, xmin, xmax, ymin, ymax))
    if candidates:
        _, xmin, xmax, ymin, ymax = min(candidates)
        return width, xmin, xmax, ymin, ymax, "getevent"
    # Official emulator-console documentation uses direct physical coordinates.
    return width, 0, width - 1, 0, height - 1, "physical_documented"


def abort(*_):
    raise TimeoutError("hardware gesture monitor interrupted")


def main(nonce, ready):
    if not re.fullmatch(r"[a-f0-9]{16}", nonce):
        raise RuntimeError("invalid rendezvous id")
    if not re.fullmatch(r"emulator-\d+\s*", adb("get-serialno")):
        raise RuntimeError("adb must target one emulator, never a physical device")
    width, xmin, xmax, ymin, ymax, source = screen_axes()
    x0 = xmin + max(1, round((xmax - xmin) * 2 / width))
    y = ymin + round((ymax - ymin) * 0.43)
    end = xmin + round((xmax - xmin) * 0.58)

    def ev(*items):
        adb("emu", "event", "send", *items, "0:0:0")

    def release():
        ev("3:47:0", "3:58:0", "3:57:-1", "1:330:0")

    def drag(a, b, n):
        for i in range(1, n+1):
            ev(f"3:53:{round(a + (b-a)*i/n)}")
            time.sleep(0.017)

    # Consume strictly rendezvous messages; do not emit raw logcat or adb error text.
    log = subprocess.Popen(
        ["adb", "logcat", "-T", "1", "-v", "raw", "-s", "LoyableQualification:E", "*:S"],
        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True,
    )
    active = None
    stages = iter([("probe", "start"), ("cancel", "start"), ("cancel", "finish"), ("commit", "start"), ("commit", "finish")])
    expected = next(stages)
    try:
        pathlib.Path(ready).touch()
        print(f"{DIAG} ready=true axis_source={source}", flush=True)
        for line in log.stdout:
            mark = re.fullmatch(r"MARKET_BACK_HW nonce=" + nonce + r" round=(probe|cancel|commit) phase=(start|finish)", line.strip())
            if not mark:
                continue
            round_, phase = mark.groups()
            if (round_,phase) != expected:
                raise RuntimeError("out of order rendezvous")
            if round_ == "probe":
                active = round_
                centre_x = round((xmin + xmax) / 2)
                centre_y = round((ymin + ymax) / 2)
                ev("3:47:0", "3:57:1", "3:58:64", f"3:53:{centre_x}", f"3:54:{centre_y}", "1:330:1")
                time.sleep(0.08)
                release()
                active = None
            elif phase == "start":
                active = round_
                ev("3:47:0", "3:57:1", "3:58:64", f"3:53:{x0}", f"3:54:{y}", "1:330:1")
                drag(x0, end, 8)
                print(f"{TOUCH} round={round_} held=true", flush=True)
            else:
                if round_ == "cancel":
                    drag(end, x0, 16)
                    time.sleep(0.12)
                release()
                active = None
                print(f"{TOUCH} round={round_} released=true", flush=True)
            expected = next(stages, None)
            if expected is None:
                return
        raise RuntimeError("logcat stopped before all gesture rounds")
    finally:
        if active is not None:
            try:
                release()
            except (subprocess.SubprocessError, RuntimeError):
                pass
        log.terminate()
        log.wait(timeout=3)


if __name__ == "__main__":
    signal.signal(signal.SIGALRM, abort)
    signal.signal(signal.SIGTERM, abort)
    signal.alarm(120)
    try:
        main(*sys.argv[1:])
    except (OSError, RuntimeError, subprocess.SubprocessError) as exc:
        # Error type only; no raw console or filesystem data in public workflow logs.
        print(f"{DIAG} error={type(exc).__name__}", flush=True)
        sys.exit(2)
