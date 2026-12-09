from vision_eval import evaluate
r=evaluate([{"expected":"leaf_a","predicted":"leaf_a","confidence":.95},{"expected":"leaf_a","predicted":"leaf_b","confidence":.9},{"expected":"unknown","predicted":"leaf_a","confidence":.4}])
assert r["count"]==3 and abs(r["macroF1"]-2/3)<1e-9 and r["unknownRecall"]==1 and r["abstentionRate"]==1/3 and r["inferenceEnabled"] is False
print("Vision metric fixture PASS, no actual model evaluated")
