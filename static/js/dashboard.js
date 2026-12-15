(function () {
  const canvas = document.getElementById("sales-chart");
  if (!canvas) return;

  const data = JSON.parse(document.getElementById("sales-chart-data").textContent || "[]");
  const tooltip = document.getElementById("sales-chart-tooltip");
  const styles = getComputedStyle(document.documentElement);
  const primaryColor = styles.getPropertyValue("--pico-primary").trim() || "#68435f";
  const mutedColor = styles.getPropertyValue("--pico-muted-color").trim() || "#697586";
  const chart = { padding: null, width: 0, height: 0 };
  let activeIndex = null;

  function draw() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, rect.width * ratio);
    canvas.height = Math.max(1, rect.height * ratio);

    const context = canvas.getContext("2d");
    context.scale(ratio, ratio);
    context.clearRect(0, 0, rect.width, rect.height);

    const compact = rect.width < 700;
    const padding = { top: 20, right: 16, bottom: 48, left: compact ? 52 : 68 };
    const chartWidth = Math.max(0, rect.width - padding.left - padding.right);
    const chartHeight = Math.max(0, rect.height - padding.top - padding.bottom);
    chart.padding = padding;
    chart.width = chartWidth;
    chart.height = chartHeight;

    const values = data.map((point) => Number(point.total) || 0);
    const maxValue = Math.max(...values, 0);
    const step = maxValue <= 0 ? 1000 : Math.pow(10, Math.floor(Math.log10(maxValue)));
    const axisMax = maxValue <= 0 ? step : Math.ceil(maxValue / (step / 2)) * (step / 2);
    const gridCount = 5;

    context.font = "11px system-ui, sans-serif";
    context.textAlign = "right";
    context.textBaseline = "middle";
    for (let index = 0; index <= gridCount; index++) {
      const y = padding.top + chartHeight - (chartHeight * index / gridCount);
      const value = axisMax * index / gridCount;
      context.strokeStyle = "rgba(111, 123, 138, .18)";
      context.beginPath();
      context.moveTo(padding.left, y);
      context.lineTo(rect.width - padding.right, y);
      context.stroke();
      context.fillStyle = mutedColor;
      context.fillText(formatValue(value), padding.left - 9, y);
    }

    context.textAlign = "center";
    context.textBaseline = "top";
    const xStep = data.length > 1 ? chartWidth / (data.length - 1) : chartWidth;
    const labelEvery = Math.max(1, Math.ceil(data.length / (compact ? 8 : 14)));
    const points = data.map((point, index) => ({
      x: data.length === 1 ? padding.left + chartWidth / 2 : padding.left + index * xStep,
      y: padding.top + chartHeight - ((Number(point.total) || 0) / (axisMax || 1) * chartHeight),
    }));

    if (points.length) {
      context.beginPath();
      points.forEach((point, index) => {
        if (index === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      });
      context.lineTo(points[points.length - 1].x, padding.top + chartHeight);
      context.lineTo(points[0].x, padding.top + chartHeight);
      context.closePath();
      context.globalAlpha = .1;
      context.fillStyle = primaryColor;
      context.fill();
      context.globalAlpha = 1;

      context.beginPath();
      points.forEach((point, index) => {
        if (index === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      });
      context.strokeStyle = primaryColor;
      context.lineWidth = 2.5;
      context.lineJoin = "round";
      context.lineCap = "round";
      context.stroke();

      points.forEach((point, index) => {
        context.beginPath();
        context.arc(point.x, point.y, index === activeIndex ? 5 : 2.5, 0, Math.PI * 2);
        context.fillStyle = index === activeIndex ? "#fff" : primaryColor;
        context.fill();
        if (index === activeIndex) {
          context.strokeStyle = primaryColor;
          context.lineWidth = 2;
          context.stroke();
        }

        if (index % labelEvery === 0 || index === data.length - 1) {
          context.save();
          context.translate(point.x, padding.top + chartHeight + 9);
          context.rotate(-Math.PI / 4);
          context.fillStyle = mutedColor;
          context.fillText(formatDate(data[index].date), 0, 0);
          context.restore();
        }
      });
    }
  }

  function formatDate(value) {
    const date = new Date(value + "T00:00:00");
    return date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  }

  function formatValue(value) {
    if (value >= 1000000) return (value / 1000000).toFixed(1) + "m";
    if (value >= 1000) return (value / 1000).toFixed(value >= 10000 ? 0 : 1) + "k";
    return Math.round(value).toString();
  }

  function showTooltip(index) {
    if (!tooltip || !data[index] || !chart.padding) return;

    activeIndex = index;
    draw();
    tooltip.textContent = `Sales on ${formatDate(data[index].date)}: MWK ${(Number(data[index].total) || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
    tooltip.hidden = false;
    const pointX = data.length === 1
      ? chart.padding.left + chart.width / 2
      : chart.padding.left + index * chart.width / (data.length - 1);
    const halfTooltip = tooltip.offsetWidth / 2;
    tooltip.style.left = `${Math.max(halfTooltip, Math.min(canvas.clientWidth - halfTooltip, pointX))}px`;
  }

  canvas.addEventListener("pointermove", (event) => {
    if (!data.length || !chart.padding) return;
    const rect = canvas.getBoundingClientRect();
    const pointerX = event.clientX - rect.left - chart.padding.left;
    const plotX = Math.max(0, Math.min(chart.width, pointerX));
    const index = data.length === 1 || chart.width === 0
      ? 0
      : Math.round(plotX / chart.width * (data.length - 1));
    showTooltip(index);
  });

  canvas.addEventListener("pointerleave", () => {
    if (document.activeElement === canvas) return;
    activeIndex = null;
    if (tooltip) tooltip.hidden = true;
    draw();
  });

  canvas.addEventListener("focus", () => {
    if (data.length) showTooltip(activeIndex === null ? 0 : activeIndex);
  });

  canvas.addEventListener("blur", () => {
    activeIndex = null;
    if (tooltip) tooltip.hidden = true;
    draw();
  });

  canvas.addEventListener("keydown", (event) => {
    if (!data.length || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Home") activeIndex = 0;
    else if (event.key === "End") activeIndex = data.length - 1;
    else if (event.key === "ArrowLeft") activeIndex = Math.max(0, (activeIndex ?? 0) - 1);
    else activeIndex = Math.min(data.length - 1, (activeIndex ?? -1) + 1);
    showTooltip(activeIndex);
  });

  window.addEventListener("resize", draw);
  draw();
})();
