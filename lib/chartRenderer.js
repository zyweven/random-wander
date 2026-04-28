const ChartRenderer = (() => {
  const DEFAULT_COLORS = [
    '#2196F3', '#4CAF50', '#FF9800', '#E91E63',
    '#9C27B0', '#00BCD4', '#8BC34A', '#FF5722',
    '#607D8B', '#3F51B5', '#009688', '#FFC107'
  ];

  const DEFAULT_THEME = {
    background: '#ffffff',
    text: '#2c3e50',
    grid: '#e2e8f0',
    border: '#cbd5e0'
  };

  function getCanvas(element) {
    if (typeof element === 'string') {
      return document.querySelector(element);
    }
    return element;
  }

  function getContext(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      console.error('无法获取Canvas上下文');
      return null;
    }
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    return ctx;
  }

  function drawPieChart(element, data, options = {}) {
    const canvas = getCanvas(element);
    if (!canvas) return null;

    const ctx = getContext(canvas);
    if (!ctx) return null;

    const rect = canvas.getBoundingClientRect();
    const {
      colors = DEFAULT_COLORS,
      theme = DEFAULT_THEME,
      title = '',
      showLabels = true,
      showLegend = true,
      holeRadius = 0.4
    } = options;

    const validData = data.filter(d => d.value > 0);
    if (validData.length === 0) {
      drawNoDataMessage(ctx, rect, theme);
      return null;
    }

    const total = validData.reduce((sum, d) => sum + d.value, 0);
    const centerX = rect.width / 2;
    const centerY = rect.height / 2 - (showLegend ? 30 : 0);
    const radius = Math.min(centerX, centerY) * 0.7;

    let startAngle = -Math.PI / 2;

    validData.forEach((item, index) => {
      const sliceAngle = (item.value / total) * 2 * Math.PI;
      const endAngle = startAngle + sliceAngle;
      const color = item.color || colors[index % colors.length];

      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      if (holeRadius > 0) {
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius * holeRadius, 0, 2 * Math.PI);
        ctx.closePath();
        ctx.fillStyle = theme.background;
        ctx.fill();
      }

      if (showLabels && sliceAngle > 0.2) {
        const midAngle = startAngle + sliceAngle / 2;
        const labelRadius = radius * 0.6;
        const labelX = centerX + Math.cos(midAngle) * labelRadius;
        const labelY = centerY + Math.sin(midAngle) * labelRadius;

        const percentage = ((item.value / total) * 100).toFixed(1) + '%';
        
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(percentage, labelX, labelY);
      }

      startAngle = endAngle;
    });

    if (showLegend) {
      drawPieLegend(ctx, validData, colors, rect, theme);
    }

    if (title) {
      ctx.fillStyle = theme.text;
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, centerX, 25);
    }

    return { canvas, ctx, data: validData };
  }

  function drawPieLegend(ctx, data, colors, rect, theme) {
    const legendX = 20;
    const legendY = rect.height - 20;
    const itemHeight = 20;
    const maxItemsPerRow = Math.floor((rect.width - 40) / 150);

    data.forEach((item, index) => {
      const row = Math.floor(index / maxItemsPerRow);
      const col = index % maxItemsPerRow;
      const x = legendX + col * 150;
      const y = legendY - (row + 1) * itemHeight;

      const color = item.color || colors[index % colors.length];

      ctx.fillStyle = color;
      ctx.fillRect(x, y - 8, 12, 12);

      ctx.fillStyle = theme.text;
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, x + 18, y);
    });
  }

  function drawBarChart(element, data, options = {}) {
    const canvas = getCanvas(element);
    if (!canvas) return null;

    const ctx = getContext(canvas);
    if (!ctx) return null;

    const rect = canvas.getBoundingClientRect();
    const {
      colors = DEFAULT_COLORS,
      theme = DEFAULT_THEME,
      title = '',
      xAxisLabel = '',
      yAxisLabel = '',
      showGrid = true,
      horizontal = false
    } = options;

    if (data.length === 0) {
      drawNoDataMessage(ctx, rect, theme);
      return null;
    }

    const padding = { top: 40, right: 30, bottom: 60, left: 50 };
    const chartWidth = rect.width - padding.left - padding.right;
    const chartHeight = rect.height - padding.top - padding.bottom;

    if (chartWidth <= 0 || chartHeight <= 0) return null;

    const maxValue = Math.max(...data.map(d => d.value));
    const minValue = Math.min(...data.map(d => d.value), 0);
    const range = maxValue - minValue || 1;

    if (showGrid) {
      drawGrid(ctx, padding, chartWidth, chartHeight, minValue, maxValue, theme);
    }

    if (horizontal) {
      const barHeight = Math.min(30, (chartHeight - 20) / data.length);
      const gap = (chartHeight - barHeight * data.length) / (data.length + 1);

      data.forEach((item, index) => {
        const barWidth = (item.value / range) * chartWidth;
        const y = padding.top + gap + index * (barHeight + gap);
        const color = item.color || colors[index % colors.length];

        ctx.fillStyle = color;
        ctx.fillRect(padding.left, y, barWidth, barHeight);

        ctx.fillStyle = theme.text;
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(item.label, padding.left - 5, y + barHeight / 2 + 3);

        ctx.textAlign = 'left';
        ctx.fillText(item.value.toString(), padding.left + barWidth + 5, y + barHeight / 2 + 3);
      });
    } else {
      const barWidth = Math.min(40, (chartWidth - 20) / data.length);
      const gap = (chartWidth - barWidth * data.length) / (data.length + 1);

      data.forEach((item, index) => {
        const barHeight = (item.value / range) * chartHeight;
        const x = padding.left + gap + index * (barWidth + gap);
        const y = padding.top + chartHeight - barHeight;
        const color = item.color || colors[index % colors.length];

        ctx.fillStyle = color;
        ctx.fillRect(x, y, barWidth, barHeight);

        ctx.fillStyle = theme.text;
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(item.label, x + barWidth / 2, rect.height - 10);
        ctx.fillText(item.value.toString(), x + barWidth / 2, y - 5);
      });
    }

    if (title) {
      ctx.fillStyle = theme.text;
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, rect.width / 2, 20);
    }

    return { canvas, ctx, data };
  }

  function drawLineChart(element, dataSeries, options = {}) {
    const canvas = getCanvas(element);
    if (!canvas) return null;

    const ctx = getContext(canvas);
    if (!ctx) return null;

    const rect = canvas.getBoundingClientRect();
    const {
      colors = DEFAULT_COLORS,
      theme = DEFAULT_THEME,
      title = '',
      xAxisLabel = '',
      yAxisLabel = '',
      showGrid = true,
      showPoints = true,
      smooth = false,
      fillArea = false
    } = options;

    if (dataSeries.length === 0 || dataSeries[0].data.length === 0) {
      drawNoDataMessage(ctx, rect, theme);
      return null;
    }

    const padding = { top: 40, right: 30, bottom: 60, left: 50 };
    const chartWidth = rect.width - padding.left - padding.right;
    const chartHeight = rect.height - padding.top - padding.bottom;

    if (chartWidth <= 0 || chartHeight <= 0) return null;

    let allValues = [];
    dataSeries.forEach(series => {
      series.data.forEach(d => allValues.push(d.value));
    });

    const maxValue = Math.max(...allValues);
    const minValue = Math.min(...allValues, 0);
    const range = maxValue - minValue || 1;

    if (showGrid) {
      drawGrid(ctx, padding, chartWidth, chartHeight, minValue, maxValue, theme);
    }

    const xLabels = dataSeries[0].data.map(d => d.label);
    const xStep = chartWidth / (xLabels.length > 1 ? xLabels.length - 1 : 1);

    dataSeries.forEach((series, seriesIndex) => {
      const color = series.color || colors[seriesIndex % colors.length];

      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;

      series.data.forEach((point, index) => {
        const x = padding.left + (xLabels.length > 1 ? index * xStep : chartWidth / 2);
        const y = padding.top + chartHeight - ((point.value - minValue) / range) * chartHeight;

        if (index === 0) {
          ctx.moveTo(x, y);
        } else if (smooth) {
          const prevPoint = series.data[index - 1];
          const prevX = padding.left + ((index - 1) * xStep);
          const prevY = padding.top + chartHeight - ((prevPoint.value - minValue) / range) * chartHeight;
          const cpX = (prevX + x) / 2;
          ctx.bezierCurveTo(cpX, prevY, cpX, y, x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });

      ctx.stroke();

      if (fillArea) {
        ctx.lineTo(padding.left + (xLabels.length > 1 ? (series.data.length - 1) * xStep : chartWidth / 2), padding.top + chartHeight);
        ctx.lineTo(padding.left, padding.top + chartHeight);
        ctx.closePath();
        ctx.fillStyle = color + '20';
        ctx.fill();
      }

      if (showPoints) {
        series.data.forEach((point, index) => {
          const x = padding.left + (xLabels.length > 1 ? index * xStep : chartWidth / 2);
          const y = padding.top + chartHeight - ((point.value - minValue) / range) * chartHeight;

          ctx.beginPath();
          ctx.arc(x, y, 4, 0, 2 * Math.PI);
          ctx.fillStyle = color;
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });
      }
    });

    xLabels.forEach((label, index) => {
      const x = padding.left + (xLabels.length > 1 ? index * xStep : chartWidth / 2);
      ctx.fillStyle = theme.text;
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, rect.height - 10);
    });

    if (title) {
      ctx.fillStyle = theme.text;
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, rect.width / 2, 20);
    }

    return { canvas, ctx, dataSeries };
  }

  function drawGrid(ctx, padding, width, height, minValue, maxValue, theme) {
    const gridLines = 5;

    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 0.5;

    for (let i = 0; i <= gridLines; i++) {
      const y = padding.top + (i * height) / gridLines;
      const value = maxValue - ((maxValue - minValue) * i) / gridLines;

      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(padding.left + width, y);
      ctx.stroke();

      ctx.fillStyle = theme.text;
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(Math.round(value).toString(), padding.left - 5, y + 3);
    }
  }

  function drawNoDataMessage(ctx, rect, theme) {
    ctx.fillStyle = theme.text;
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('暂无数据', rect.width / 2, rect.height / 2);
  }

  function clearChart(element) {
    const canvas = getCanvas(element);
    if (!canvas) return false;

    const ctx = getContext(canvas);
    if (!ctx) return false;

    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    return true;
  }

  return {
    DEFAULT_COLORS,
    DEFAULT_THEME,
    drawPieChart,
    drawBarChart,
    drawLineChart,
    clearChart
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ChartRenderer;
}
