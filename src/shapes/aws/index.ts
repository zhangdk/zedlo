import type { ShapePackManifest } from '../../types/shape';
import { ec2Shape } from './shapes/ec2';
import { lambdaShape } from './shapes/lambda';
import { ecsShape } from './shapes/ecs';
import { fargateShape } from './shapes/fargate';
import { s3Shape } from './shapes/s3';
import { ebsShape } from './shapes/ebs';
import { efsShape } from './shapes/efs';
import { rdsShape } from './shapes/rds';
import { dynamodbShape } from './shapes/dynamodb';
import { elasticacheShape } from './shapes/elasticache';
import { vpcShape } from './shapes/vpc';
import { albShape } from './shapes/alb';
import { cloudfrontShape } from './shapes/cloudfront';
import { route53Shape } from './shapes/route53';
import { sqsShape } from './shapes/sqs';
import { snsShape } from './shapes/sns';
import { eventbridgeShape } from './shapes/eventbridge';
import { iamShape } from './shapes/iam';
import { wafShape } from './shapes/waf';
import { kinesisShape } from './shapes/kinesis';
import { eksShape } from './shapes/eks';
import en from './i18n/en.json';
import zh from './i18n/zh.json';

export const awsShapePack: ShapePackManifest = {
  id: 'aws',
  nameKey: 'shapePack.aws.name',
  version: '0.1.0',
  categories: [
    {
      id: 'compute',
      nameKey: 'shapePack.aws.compute',
      shapes: ['aws-ec2', 'aws-lambda', 'aws-ecs', 'aws-fargate'],
    },
    {
      id: 'storage',
      nameKey: 'shapePack.aws.storage',
      shapes: ['aws-s3', 'aws-ebs', 'aws-efs'],
    },
    {
      id: 'database',
      nameKey: 'shapePack.aws.database',
      shapes: ['aws-rds', 'aws-dynamodb', 'aws-elasticache'],
    },
    {
      id: 'network',
      nameKey: 'shapePack.aws.network',
      shapes: ['aws-vpc', 'aws-alb', 'aws-cloudfront', 'aws-route53'],
    },
    {
      id: 'messaging',
      nameKey: 'shapePack.aws.messaging',
      shapes: ['aws-sqs', 'aws-sns', 'aws-eventbridge'],
    },
    {
      id: 'security',
      nameKey: 'shapePack.aws.security',
      shapes: ['aws-iam', 'aws-waf'],
    },
    {
      id: 'analytics',
      nameKey: 'shapePack.aws.analytics',
      shapes: ['aws-kinesis'],
    },
    {
      id: 'container',
      nameKey: 'shapePack.aws.container',
      shapes: ['aws-eks'],
    },
  ],
  shapes: [
    ec2Shape,
    lambdaShape,
    ecsShape,
    fargateShape,
    s3Shape,
    ebsShape,
    efsShape,
    rdsShape,
    dynamodbShape,
    elasticacheShape,
    vpcShape,
    albShape,
    cloudfrontShape,
    route53Shape,
    sqsShape,
    snsShape,
    eventbridgeShape,
    iamShape,
    wafShape,
    kinesisShape,
    eksShape,
  ],
  i18n: { en, zh },
};
