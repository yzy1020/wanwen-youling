const rounded=value=>Math.round(value*1000)/1000;
const pointString=points=>points.map(p=>p.map(rounded).join(',')).join(' ');

// An interior edge is made once, then used in opposite directions by its two pieces.
function edge(start,end,depth,side) {
  if (!depth) return [start,end];
  const dx=end[0]-start[0],dy=end[1]-start[1],length=Math.hypot(dx,dy);
  const at=(t,offset=0)=>[start[0]+dx*t-dy/length*offset,start[1]+dy*t+dx/length*offset];
  return [start,at(.35),at(.43,depth*side),at(.57,depth*side),at(.65),end];
}

export function buildChallenge(definition,level) {
  const layout=definition.layouts[level.layoutId];
  if (!layout) throw Error(`Unknown puzzle layout: ${level.layoutId}`);
  const {columns,rows}=layout;
  const [sourceWidth,sourceHeight]=level.imageDimensions;
  const scale=Math.min(definition.imageBounds.width/sourceWidth,definition.imageBounds.height/sourceHeight);
  const width=sourceWidth*scale,height=sourceHeight*scale;
  const imageBox={x:definition.imageCenter[0]-width/2,y:definition.imageCenter[1]-height/2,width,height};
  const cellWidth=width/columns,cellHeight=height/rows;
  const depth=Math.min(cellWidth,cellHeight)*layout.connectorDepth;
  const vertex=(column,row)=>[imageBox.x+column*cellWidth,imageBox.y+row*cellHeight];
  const horizontal=Array.from({length:rows+1},(_,r)=>Array.from({length:columns},(_,c)=>edge(vertex(c,r),vertex(c+1,r),r===0||r===rows?0:depth,(r+c)%2?1:-1)));
  const vertical=Array.from({length:rows},(_,r)=>Array.from({length:columns+1},(_,c)=>edge(vertex(c,r),vertex(c,r+1),c===0||c===columns?0:depth,(r+c)%2?1:-1)));
  const pieces=[];
  for(let row=0;row<rows;row++) for(let column=0;column<columns;column++) {
    const index=pieces.length;
    const paths=[horizontal[row][column],vertical[row][column+1],[...horizontal[row+1][column]].reverse(),[...vertical[row][column]].reverse()];
    const polygon=paths.flatMap(path=>path.slice(0,-1));
    const center=[imageBox.x+(column+.5)*cellWidth,imageBox.y+(row+.5)*cellHeight].map(rounded);
    const anchor=definition.trayAnchors[index];
    if (!anchor) throw Error(`Missing tray anchor for piece ${index+1}`);
    pieces.push({id:`p${index+1}`,label:`第 ${row+1} 行、第 ${column+1} 列拼块`,points:pointString(polygon),center,initialPosition:anchor.map((v,i)=>rounded(v-center[i])),targetPosition:[0,0],initialRotation:[90,-90,180,0][index%4],targetRotation:0});
  }
  return {...definition,...level,imageBox,pieces};
}

export function polygonPoints(piece) {
  return piece.points.split(' ').map(point=>point.split(',').map(Number));
}
