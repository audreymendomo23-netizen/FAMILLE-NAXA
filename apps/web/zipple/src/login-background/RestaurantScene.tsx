import React from "react";
import "./restaurant-scene.css";

/** Decorative CSS 3D scene, kept outside the accessible sign-in controls. */
export function RestaurantScene({paused}:{paused:boolean}){
  return <div className="zipple-restaurant-scene" data-paused={paused} aria-hidden="true">
    <div className="zr-halo zr-halo-left"/><div className="zr-halo zr-halo-right"/>
    <div className="zr-stage zr-stage-left"><div className="zr-object zr-cloche-object">
      <div className="zr-shadow"/><div className="zr-plate"><i/><i/></div>
      <div className="zr-meal"><b/><b/><b/><b/><b/></div>
      <div className="zr-dome"><i className="zr-handle"/><i className="zr-glint"/><i className="zr-rim"/></div>
    </div></div>
    <div className="zr-stage zr-stage-right"><div className="zr-object zr-drink-object">
      <div className="zr-shadow"/><div className="zr-saucer"/>
      <div className="zr-cup"><i className="zr-cup-rim"/><i className="zr-cup-liquid"/><i className="zr-cup-handle"/></div>
      <div className="zr-steam"><i/><i/><i/></div>
    </div></div>
    <div className="zr-spark zr-spark-1"/><div className="zr-spark zr-spark-2"/><div className="zr-spark zr-spark-3"/>
  </div>;
}
