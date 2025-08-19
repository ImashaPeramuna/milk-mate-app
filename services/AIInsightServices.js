import { Timestamp } from 'firebase/firestore';

export const normalizeCowId = (cowId) => {
  if (!cowId) return '';
  return cowId.toString().split(' ')[0];
};

export const generateInsights = (cows, milkRecords, healthRecords, feedingRecords, navigation) => {
  const generatedInsights = [];
  const healthThresholds = ['sick', 'poor', 'unhealthy', 'bad', 'skin', 'kgkt'];

  const sortByDate = (records, dateField = 'date') => {
    return records.sort((a, b) => {
      const dateA = a[dateField] instanceof Timestamp ? a[dateField].toDate() : new Date(a[dateField]);
      const dateB = b[dateField] instanceof Timestamp ? b[dateField].toDate() : new Date(b[dateField]);
      return dateB - dateA;
    });
  };

  const groupMilkByDate = (records) => {
    const grouped = {};
    records.forEach(record => {
      const dateKey = record.date.split('T')[0]; // Use YYYY-MM-DD
      if (!grouped[dateKey]) grouped[dateKey] = 0;
      grouped[dateKey] += parseFloat(record.liters);
    });
    return Object.entries(grouped).map(([date, liters]) => ({ date, liters })).sort((a, b) => new Date(b.date) - new Date(a.date));
  };

  const daysDifference = (date1, date2) => {
    const d1 = new Date(date1);
    const d2 = new Date(date2);
    return Math.floor(Math.abs(d1 - d2) / (1000 * 60 * 60 * 24));
  };

  const calculateWeightedMovingAverage = (data, window = 3) => {
    if (data.length < 2) return 0;
    let total = 0;
    let weightSum = 0;
    const maxWeight = Math.min(data.length, window);
    for (let i = 0; i < maxWeight; i++) {
      const weight = (maxWeight - i) / maxWeight; // Linearly decreasing weights
      total += data[i].liters * weight;
      weightSum += weight;
    }
    return total / weightSum;
  };

  const getBreedFeedRecommendations = (breed, age) => {
    const recommendations = {
      'jncw': age > 10 ? ['grain', 'protein mix'] : ['grain', 'supplement'],
      'Dudjd': ['protein mix', 'grsss'],
      'default': ['grain', 'protein mix', 'supplement'],
    };
    return recommendations[breed] || recommendations['default'];
  };

  const getMilkProductionThreshold = (breed, age) => {
    const thresholds = {
      'jncw': age > 10 ? 15 : 20,
      'Dudjd': 12,
      'default': 15,
    };
    return thresholds[breed] || thresholds['default'];
  };

  const currentDate = new Date();

  cows.forEach(cow => {
    const cowId = normalizeCowId(cow.cowId);
    const cowMilkRecords = sortByDate(milkRecords.filter(r => normalizeCowId(r.cowId) === cowId));
    const cowHealthRecords = sortByDate(healthRecords.filter(h => normalizeCowId(h.cowId) === cowId));
    const cowFeedingRecords = sortByDate(feedingRecords.filter(f => normalizeCowId(f.cowId) === cowId));
    const dailyMilk = groupMilkByDate(cowMilkRecords);

    console.log(`Processing cow ${cow.name} (ID: ${cowId}):`, {
      milkRecords: cowMilkRecords.length,
      dailyMilkDays: dailyMilk.length,
      healthRecords: cowHealthRecords.length,
      feedingRecords: cowFeedingRecords.length,
    });

    // Milk Production Insights
    let milkConfidence = dailyMilk.length > 5 ? 'high' : dailyMilk.length > 2 ? 'medium' : 'low';
    if (cowMilkRecords.length >= 2) {
      const weightedAvg = calculateWeightedMovingAverage(dailyMilk);
      const latestMilk = dailyMilk[0].liters;
      const percentChange = Math.abs(((weightedAvg - latestMilk) / latestMilk) * 100).toFixed(1);
      const predictedChange = weightedAvg > latestMilk ? 'increase' : 'decrease';

      if (Math.abs(weightedAvg - latestMilk) > 0.5 && percentChange > 5) {
        let descriptionKey = 'aiInsights:milkProductionTrend';
        const latestMilkDate = new Date(dailyMilk[0].date);
        if (daysDifference(currentDate, latestMilkDate) > 7) {
          descriptionKey = 'aiInsights:milkProductionTrendOutdated';
        }
        generatedInsights.push({
          title: 'aiInsights:milkProductionTrendTitle',
          description: descriptionKey,
          descriptionParams: {
            cowName: cow.name,
            cowId: cow.cowId,
            predictedChange: `aiInsights:predictedChange_${predictedChange}`,
            percentChange,
            confidence: `aiInsights:confidence_${milkConfidence}`,
          },
          icon: 'chart-line',
          cowId: cow.cowId,
          action: () => navigation.navigate('MilkRecording', { cowId: cow.cowId }),
        });
      }
    } else if (cowMilkRecords.length === 1) {
      const milkThreshold = getMilkProductionThreshold(cow.breed, cow.age);
      let descriptionKey = 'aiInsights:currentMilkProduction';
      if (cowMilkRecords[0].liters < milkThreshold) {
        descriptionKey = 'aiInsights:currentMilkProductionBelowThreshold';
      }
      if (daysDifference(currentDate, cowMilkRecords[0].date) > 7) {
        descriptionKey = descriptionKey === 'aiInsights:currentMilkProduction' 
          ? 'aiInsights:currentMilkProductionOutdated' 
          : 'aiInsights:currentMilkProductionBelowThresholdOutdated';
      }
      generatedInsights.push({
        title: 'aiInsights:currentMilkProductionTitle',
        description: descriptionKey,
        descriptionParams: {
          cowName: cow.name,
          cowId: cow.cowId,
          liters: cowMilkRecords[0].liters,
          date: cowMilkRecords[0].date,
          threshold: milkThreshold,
          breed: cow.breed,
        },
        icon: 'chart-bar',
        cowId: cow.cowId,
        action: () => navigation.navigate('MilkRecording', { cowId: cow.cowId }),
      });
    } else {
      generatedInsights.push({
        title: 'aiInsights:noMilkRecordsTitle',
        description: 'aiInsights:noMilkRecords',
        descriptionParams: {
          cowName: cow.name,
          cowId: cow.cowId,
        },
        icon: 'information-outline',
        cowId: cow.cowId,
        action: () => navigation.navigate('MilkRecording', { cowId: cow.cowId }),
      });
    }

    // Health Alert
    if (cowHealthRecords.length > 0) {
      const latestHealth = cowHealthRecords[0].status.toLowerCase();
      if (healthThresholds.includes(latestHealth)) {
        let severityScore = healthThresholds.indexOf(latestHealth) + 1;
        let descriptionKey = 'aiInsights:healthAlert';
        const latestHealthDate = cowHealthRecords[0].date instanceof Timestamp ? cowHealthRecords[0].date.toDate() : new Date(cowHealthRecords[0].date);
        if (daysDifference(currentDate, latestHealthDate) > 14) {
          descriptionKey = 'aiInsights:healthAlertOutdated';
        }
        // Cross-correlation with milk
        let milkCorrelation = '';
        if (cowMilkRecords.length > 0 && cowMilkRecords[0].liters < getMilkProductionThreshold(cow.breed, cow.age)) {
          milkCorrelation = 'aiInsights:healthMilkCorrelation';
        }
        // Check frequency of health issues
        let healthIssuesText = '';
        const recentHealthIssues = cowHealthRecords.filter(h => {
          const hDate = h.date instanceof Timestamp ? h.date.toDate() : new Date(h.date);
          return daysDifference(currentDate, hDate) <= 30 && healthThresholds.includes(h.status.toLowerCase());
        }).length;
        if (recentHealthIssues > 1) {
          healthIssuesText = 'aiInsights:multipleHealthIssues';
        }
        generatedInsights.push({
          title: 'aiInsights:healthAlertTitle',
          description: descriptionKey,
          descriptionParams: {
            cowName: cow.name,
            cowId: cow.cowId,
            healthStatus: latestHealth,
            severity: severityScore,
            maxSeverity: healthThresholds.length,
            notes: cowHealthRecords[0].notes || 'aiInsights:scheduleVetImmediately',
            milkCorrelation,
            healthIssues: healthIssuesText,
            recentHealthIssues,
          },
          icon: 'alert-circle',
          cowId: cow.cowId,
          action: () => navigation.navigate('HealthFeeding', { tab: 'health', cowId: cow.cowId }),
          scheduleVet: () => navigation.navigate('Calendar', {
            eventTitle: 'aiInsights:vetAppointmentTitle',
            eventTitleParams: { cowName: cow.name, cowId: cow.cowId },
            eventDate: new Date().toISOString(),
            eventNotes: 'aiInsights:vetAppointmentNotes',
            eventNotesParams: { healthStatus: latestHealth, notes: cowHealthRecords[0].notes || '' },
          }),
        });
      }
    }

    // Feed Optimization
    if (cowFeedingRecords.length > 0) {
      const latestFeed = cowFeedingRecords[0];
      const optimalFeeds = getBreedFeedRecommendations(cow.breed, cow.age);
      const lowQuantityThreshold = cow.age > 10 ? 10 : 15;

      let descriptionKey = '';
      if (parseFloat(latestFeed.quantity) < lowQuantityThreshold) {
        descriptionKey = 'aiInsights:feedIncreaseQuantity';
      } else if (!optimalFeeds.includes(latestFeed.feedType.toLowerCase())) {
        descriptionKey = 'aiInsights:feedSwitchQuality';
      }
      if (descriptionKey) {
        const latestFeedDate = latestFeed.date instanceof Timestamp ? latestFeed.date.toDate() : new Date(latestFeed.date);
        if (daysDifference(currentDate, latestFeedDate) > 7) {
          descriptionKey += 'Outdated';
        }
        // Cross-correlation with health and milk
        let healthCorrelation = '';
        if (cowHealthRecords.length > 0 && healthThresholds.includes(cowHealthRecords[0].status.toLowerCase())) {
          healthCorrelation = 'aiInsights:feedHealthCorrelation';
        }
        let milkCorrelation = '';
        if (cowMilkRecords.length > 0 && cowMilkRecords[0].liters < getMilkProductionThreshold(cow.breed, cow.age)) {
          milkCorrelation = 'aiInsights:feedMilkCorrelation';
        }
        generatedInsights.push({
          title: 'aiInsights:feedOptimizationTitle',
          description: descriptionKey,
          descriptionParams: {
            cowName: cow.name,
            cowId: cow.cowId,
            quantity: latestFeed.quantity,
            threshold: lowQuantityThreshold,
            optimalFeeds: optimalFeeds.join(' or '),
            healthCorrelation,
            milkCorrelation,
          },
          icon: 'food',
          cowId: cow.cowId,
          action: () => navigation.navigate('HealthFeeding', { tab: 'feeding', cowId: cow.cowId }),
        });
      }
    }
  });

  return generatedInsights;
};