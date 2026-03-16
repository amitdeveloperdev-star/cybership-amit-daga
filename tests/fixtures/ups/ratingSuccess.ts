export const upsRatingSuccessBody = {
  rateResponse: {
    ratedShipment: [
      {
        service: {
          code: '03',
          description: 'Ground'
        },
        totalCharges: {
          currencyCode: 'USD',
          monetaryValue: '12.34'
        },
        transportationCharges: {
          currencyCode: 'USD',
          monetaryValue: '10.00'
        },
        timeInTransit: {
          daysInTransit: 3,
          deliveryDate: '2026-03-20'
        }
      }
    ]
  }
};

