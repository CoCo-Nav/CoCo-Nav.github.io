// Times in seconds on the final FPV edit. Both the player and the thumbnail
// exporter use these cuts. A still must fall inside its own shot.
globalThis.COCO_FLIGHT = {
  duration: 60,
  shots: [
    {
      id: 'downtown', at: 0, still: 1.15, map: 'Town10HD_Opt',
      place: ['Downtown', '市中心'], sky: ['Daylight', '日间'],
      name: ['Downtown', '市中心路口'],
      caption: ['Traffic at the intersection', '十字路口的车流']
    },
    {
      id: 'cafe', at: 5, still: 8.1, map: 'Town10HD_Opt',
      place: ['Downtown', '市中心'], sky: ['Daylight', '日间'],
      name: ['Café group', '咖啡馆外'],
      caption: ['A group chats outside the café', '行人在咖啡馆外交谈']
    },
    {
      id: 'jiading', at: 10, still: 11.25, map: 'Town_C',
      place: ['Jiading', '嘉定'], sky: ['After rain', '雨后'],
      name: ['Jiading bus', '嘉定林荫道'],
      caption: ['A bus on a tree-lined street', '公交车驶过林荫道']
    },
    {
      id: 'pedestrians', at: 16, still: 18.15, map: 'Town_C',
      place: ['Jiading', '嘉定'], sky: ['After rain', '雨后'],
      name: ['Passing pairs', '双向人流'],
      caption: ['Pedestrians pass each other', '两对行人擦肩而过']
    },
    {
      id: 'campus', at: 20, still: 20.33, map: 'Town15',
      place: ['Barcelona campus', '巴塞罗那校园'], sky: ['Daylight', '日间'],
      name: ['Roundabout', '校园环岛'],
      caption: ['From the roundabout to the crosswalk', '从校园环岛飞向斑马线']
    },
    {
      id: 'grove', at: 26, still: 28.2, map: 'Town15',
      place: ['Barcelona campus', '巴塞罗那校园'], sky: ['Daylight', '日间'],
      name: ['Campus ride', '林间骑行'],
      caption: ['A cyclist passes pedestrians', '骑行者从行人身旁经过']
    },
    {
      id: 'waterfront', at: 30, still: 33.25,
      place: ['Waterfront', '海滨'], sky: ['Golden hour', '黄昏'],
      name: ['Promenade', '海滨步道'],
      caption: ['Sunset along the promenade', '夕阳下的海滨步道']
    },
    {
      id: 'signals', at: 35, still: 36.05,
      place: ['Boulevard', '城市主干道'], sky: ['Daylight', '日间'],
      name: ['Traffic lights', '信号灯路口'],
      caption: ['Crosswalks at a signalized junction', '信号灯下的斑马线']
    },
    {
      id: 'cyclist', at: 40, still: 42.3,
      place: ['Waterfront', '海滨街区'], sky: ['After rain', '雨后'],
      name: ['Curbside ride', '沿街骑行'],
      caption: ['A cyclist rides along the curb', '骑行者沿路边前行']
    },
    {
      id: 'market', at: 45, still: 47.55,
      place: ['Market', '街市'], sky: ['Blue hour', '暮色'],
      name: ['Market group', '街角交谈'],
      caption: ['Three people chat on the corner', '三位行人在街角交谈']
    },
    {
      id: 'old-town', at: 50, still: 52.2,
      place: ['Old town', '老城'], sky: ['Light snow', '小雪'],
      name: ['Snowy street', '雪中老城'],
      caption: ['A stop sign on a snowy street', '积雪路口的停车让行标志']
    },
    {
      id: 'night-market', at: 55, still: 58.85,
      place: ['Night market', '夜市'], sky: ['Rainy night', '雨夜'],
      name: ['Night traffic', '雨夜车流'],
      caption: ['Headlights at a rainy intersection', '雨夜路口的车灯']
    }
  ]
};
