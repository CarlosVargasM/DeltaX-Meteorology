"""Local zero-shot forecasting; no cloud API. Input: regular numeric series."""
import argparse
import json
import numpy as np
import timesfm

def load_model(horizon, context):
    model = timesfm.TimesFM_2p5_200M_torch.from_pretrained("google/timesfm-2.5-200m-pytorch")
    model.compile(timesfm.ForecastConfig(max_context=context, max_horizon=horizon, normalize_inputs=True, use_continuous_quantile_head=True, fix_quantile_crossing=True))
    return model

def run(values, horizon):
    y = np.asarray(values, dtype=float)
    if y.ndim != 1 or not np.isfinite(y).all() or horizon < 1 or len(y) < max(20, 2*horizon):
        raise ValueError("Require regular finite observations and sufficient holdout history")
    context = min(16384, ((len(y) + 31) // 32) * 32)
    model = load_model(horizon, context)
    train, actual = y[:-horizon], y[-horizon:]
    point, quantiles = model.forecast(horizon=horizon, inputs=[train[-context:]])
    pred = np.asarray(point[0])
    baseline = np.repeat(train[-1], horizon)
    def metrics(p):
        return {"mae": float(np.mean(abs(p-actual))), "rmse": float(np.sqrt(np.mean((p-actual)**2)))}
    q = np.asarray(quantiles[0])
    result = {"timesfm": metrics(pred), "persistence": metrics(baseline),
              "holdout_actual": actual.tolist(), "holdout_prediction": pred.tolist(),
              "holdout_quantiles": q.tolist(), "context_capacity": context, "input_observations": len(y), "forecast_context_observations": min(len(y), context), "operational_approval": False}
    future, fq = model.forecast(horizon=horizon, inputs=[y[-context:]])
    result.update(forecast=np.asarray(future[0]).tolist(), forecast_quantiles=np.asarray(fq[0]).tolist())
    return result

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("input", help="JSON array of regularly spaced numeric observations")
    parser.add_argument("--horizon", type=int, default=7)
    args = parser.parse_args()
    with open(args.input, encoding="utf-8") as f:
        values = json.load(f)
    print(json.dumps(run(values, args.horizon), allow_nan=False))
